import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/utils/formatters.dart';
import '../../shared/services/auth_provider.dart';
import '../../shared/widgets/common_widgets.dart';
import '../../theme/app_theme.dart';

/// Unified Authentication Hub supporting:
/// 1. Sign In + Login 6-digit MFA OTP verification
/// 2. Customer KYC Registration + Email Verification 6-digit OTP
/// 3. Vendor B2B Registration (GSTIN, RERA, CIN/MSME) + Email Verification OTP
/// 4. Forgot Password 3-step OTP -> verify-otp -> reset-password flow
class AuthScreen extends StatefulWidget {
  final int initialTab;

  const AuthScreen({super.key, this.initialTab = 0});

  @override
  State<AuthScreen> createState() => _AuthScreenState();
}

class _AuthScreenState extends State<AuthScreen>
    with SingleTickerProviderStateMixin {
  late final TabController _tabs;

  @override
  void initState() {
    super.initState();
    _tabs = TabController(
      length: 3,
      vsync: this,
      initialIndex: widget.initialTab.clamp(0, 2),
    );
  }

  @override
  void dispose() {
    _tabs.dispose();
    super.dispose();
  }

  void _openForgotPasswordSheet() {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (_) => const _ForgotPasswordSheet(),
    );
  }

  void _openVerifyEmailSheet(String email, {String? initialBanner}) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (_) => _EmailOtpVerificationSheet(
        email: email,
        bannerMessage: initialBanner,
        onVerified: () {
          _tabs.animateTo(0);
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text('Email verified! You can now sign in.'),
            ),
          );
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final busy = context.watch<AuthProvider>().isBusy;

    return Scaffold(
      appBar: AppBar(
        title: const Text('Anuradha Portal Auth'),
        actions: [
          IconButton(
            tooltip: 'Configure Backend Server',
            onPressed: () => showServerConfigSheet(context),
            icon: const Icon(Icons.dns_outlined),
          ),
        ],
        bottom: TabBar(
          controller: _tabs,
          tabs: const [
            Tab(text: 'Sign In'),
            Tab(text: 'Buyer Sign Up'),
            Tab(text: 'Vendor Partner'),
          ],
        ),
      ),
      body: SafeArea(
        child: Stack(
          children: [
            TabBarView(
              controller: _tabs,
              children: [
                _SignInTab(
                  onForgotPassword: _openForgotPasswordSheet,
                  onNeedEmailVerify: (email) => _openVerifyEmailSheet(email),
                  onAuthenticated: () {
                    if (Navigator.of(context).canPop()) {
                      Navigator.of(context).pop();
                    }
                  },
                ),
                _CustomerRegisterTab(
                  onRegistered: (email, msg) =>
                      _openVerifyEmailSheet(email, initialBanner: msg),
                ),
                _VendorRegisterTab(
                  onRegistered: (email, msg) =>
                      _openVerifyEmailSheet(email, initialBanner: msg),
                ),
              ],
            ),
            if (busy)
              Container(
                color: Colors.black.withValues(alpha: 0.25),
                child: const Center(
                  child: CircularProgressIndicator(color: AppColors.gold),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

class _SignInTab extends StatefulWidget {
  final VoidCallback onForgotPassword;
  final ValueChanged<String> onNeedEmailVerify;
  final VoidCallback onAuthenticated;

  const _SignInTab({
    required this.onForgotPassword,
    required this.onNeedEmailVerify,
    required this.onAuthenticated,
  });

  @override
  State<_SignInTab> createState() => _SignInTabState();
}

class _SignInTabState extends State<_SignInTab> {
  final _formKey = GlobalKey<FormState>();
  final _email = TextEditingController();
  final _password = TextEditingController();
  final _mfaOtp = TextEditingController();
  bool _obscure = true;
  String? _mfaChallengeToken;
  String? _errorBanner;

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    _mfaOtp.dispose();
    super.dispose();
  }

  Future<void> _submitLogin() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() => _errorBanner = null);
    final auth = context.read<AuthProvider>();
    try {
      final outcome = await auth.login(
        email: _email.text,
        password: _password.text,
      );
      if (!mounted) return;
      if (outcome.mfaRequired && outcome.challengeToken != null) {
        setState(() {
          _mfaChallengeToken = outcome.challengeToken;
          _errorBanner = null;
        });
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              outcome.message ??
                  'Enter the 6-digit MFA code sent to your email.',
            ),
          ),
        );
      } else {
        widget.onAuthenticated();
      }
    } catch (e) {
      if (!mounted) return;
      final msg = e.toString();
      setState(() => _errorBanner = msg);
    }
  }

  Future<void> _submitMfa() async {
    final otp = _mfaOtp.text.trim();
    if (otp.length != 6) {
      setState(() => _errorBanner = 'Enter the 6-digit MFA code.');
      return;
    }
    setState(() => _errorBanner = null);
    try {
      await context.read<AuthProvider>().verifyMfa(
        challengeToken: _mfaChallengeToken!,
        otp: otp,
      );
      if (!mounted) return;
      widget.onAuthenticated();
    } catch (e) {
      if (!mounted) return;
      setState(() => _errorBanner = e.toString());
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();

    return SingleChildScrollView(
      padding: const EdgeInsets.all(20),
      child: Form(
        key: _formKey,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Card(
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Row(
                  children: [
                    const Icon(Icons.link_rounded, color: AppColors.gold),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text(
                            'Connected API Endpoint',
                            style: TextStyle(
                              fontSize: 11,
                              color: AppColors.textMuted,
                            ),
                          ),
                          Text(
                            auth.baseUrl,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              fontWeight: FontWeight.w700,
                              fontSize: 13,
                            ),
                          ),
                        ],
                      ),
                    ),
                    TextButton(
                      onPressed: () => showServerConfigSheet(context),
                      child: const Text('Change'),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 16),
            if (_errorBanner != null) ...[
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: Colors.red.withValues(alpha: 0.1),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: Colors.red.withValues(alpha: 0.35)),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      _errorBanner!,
                      style: const TextStyle(color: Colors.redAccent),
                    ),
                    if (_errorBanner!.toLowerCase().contains('verify'))
                      TextButton(
                        onPressed: () =>
                            widget.onNeedEmailVerify(_email.text.trim()),
                        child: const Text('Verify Email OTP Now'),
                      ),
                  ],
                ),
              ),
              const SizedBox(height: 14),
            ],
            if (_mfaChallengeToken == null) ...[
              TextFormField(
                controller: _email,
                keyboardType: TextInputType.emailAddress,
                textInputAction: TextInputAction.next,
                decoration: const InputDecoration(
                  labelText: 'Email Address',
                  prefixIcon: Icon(Icons.email_outlined),
                ),
                validator: InputValidators.email,
              ),
              const SizedBox(height: 14),
              TextFormField(
                controller: _password,
                obscureText: _obscure,
                decoration: InputDecoration(
                  labelText: 'Password',
                  prefixIcon: const Icon(Icons.lock_outline_rounded),
                  suffixIcon: IconButton(
                    onPressed: () => setState(() => _obscure = !_obscure),
                    icon: Icon(
                      _obscure ? Icons.visibility_off : Icons.visibility,
                    ),
                  ),
                ),
                validator: (v) =>
                    (v == null || v.isEmpty) ? 'Password is required.' : null,
              ),
              const SizedBox(height: 8),
              Align(
                alignment: Alignment.centerRight,
                child: TextButton(
                  onPressed: widget.onForgotPassword,
                  child: const Text('Forgot Password?'),
                ),
              ),
              const SizedBox(height: 8),
              ElevatedButton(
                onPressed: auth.isBusy ? null : _submitLogin,
                child: const Text('Sign In Securely'),
              ),
            ] else ...[
              Text(
                'Two-Factor Authentication',
                style: Theme.of(
                  context,
                ).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w800),
              ),
              const SizedBox(height: 6),
              Text(
                'Enter the 6-digit verification code sent to ${_email.text.trim()}.',
                style: const TextStyle(color: AppColors.textMuted),
              ),
              const SizedBox(height: 14),
              TextFormField(
                controller: _mfaOtp,
                keyboardType: TextInputType.number,
                maxLength: 6,
                decoration: const InputDecoration(
                  labelText: '6-Digit MFA Code',
                  prefixIcon: Icon(Icons.security_rounded),
                ),
              ),
              const SizedBox(height: 12),
              ElevatedButton(
                onPressed: auth.isBusy ? null : _submitMfa,
                child: const Text('Verify & Continue'),
              ),
              TextButton(
                onPressed: () => setState(() => _mfaChallengeToken = null),
                child: const Text('Back to Email & Password'),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _CustomerRegisterTab extends StatefulWidget {
  final void Function(String email, String message) onRegistered;

  const _CustomerRegisterTab({required this.onRegistered});

  @override
  State<_CustomerRegisterTab> createState() => _CustomerRegisterTabState();
}

class _CustomerRegisterTabState extends State<_CustomerRegisterTab> {
  final _formKey = GlobalKey<FormState>();
  final _fullName = TextEditingController();
  final _email = TextEditingController();
  final _phone = TextEditingController();
  final _city = TextEditingController();
  final _state = TextEditingController();
  final _govtId = TextEditingController();
  final _password = TextEditingController();
  final _confirm = TextEditingController();
  String _residenceType = 'Resident Indian (Domestic)';
  String _interest = 'Luxury Villas & Estates';
  bool _mfa = true;

  @override
  void dispose() {
    _fullName.dispose();
    _email.dispose();
    _phone.dispose();
    _city.dispose();
    _state.dispose();
    _govtId.dispose();
    _password.dispose();
    _confirm.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    try {
      final res = await context.read<AuthProvider>().registerCustomer(
        fullName: _fullName.text,
        email: _email.text,
        phone: _phone.text,
        password: _password.text,
        confirmPassword: _confirm.text,
        govtId: _govtId.text,
        residenceType: _residenceType,
        propertyInterest: _interest,
        city: _city.text,
        state: _state.text,
        mfaEnabled: _mfa,
      );
      if (!mounted) return;
      widget.onRegistered(
        _email.text.trim(),
        res['message']?.toString() ??
            'Account created! Verify the OTP sent to your email.',
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      padding: const EdgeInsets.all(20),
      child: Form(
        key: _formKey,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            TextFormField(
              controller: _fullName,
              decoration: const InputDecoration(labelText: 'Full Name *'),
              validator: (v) => InputValidators.requiredText(v, 'Full name'),
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _email,
              keyboardType: TextInputType.emailAddress,
              decoration: const InputDecoration(labelText: 'Email Address *'),
              validator: InputValidators.email,
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _phone,
              keyboardType: TextInputType.phone,
              decoration: const InputDecoration(labelText: 'Mobile Phone *'),
              validator: InputValidators.phone,
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: TextFormField(
                    controller: _city,
                    decoration: const InputDecoration(labelText: 'City'),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: TextFormField(
                    controller: _state,
                    decoration: const InputDecoration(labelText: 'State'),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            DropdownButtonFormField<String>(
              initialValue: _residenceType,
              isExpanded: true,
              decoration: const InputDecoration(labelText: 'Buyer Profile'),
              items:
                  const [
                        'Resident Indian (Domestic)',
                        'Non-Resident Indian (NRI)',
                        'Overseas Citizen (OCI/PIO)',
                        'Institutional Investor',
                      ]
                      .map(
                        (e) => DropdownMenuItem(
                          value: e,
                          child: Text(e, overflow: TextOverflow.ellipsis),
                        ),
                      )
                      .toList(),
              onChanged: (v) {
                if (v != null) setState(() => _residenceType = v);
              },
            ),
            const SizedBox(height: 12),
            DropdownButtonFormField<String>(
              initialValue: _interest,
              isExpanded: true,
              decoration: const InputDecoration(labelText: 'Primary Interest'),
              items:
                  const [
                        'Luxury Villas & Estates',
                        'Sky Apartments & Penthouses',
                        'Mansion Plots & Land',
                        'Gated Enclaves',
                        'Commercial Hubs',
                        'Residential Lands & Ventures',
                      ]
                      .map(
                        (e) => DropdownMenuItem(
                          value: e,
                          child: Text(e, overflow: TextOverflow.ellipsis),
                        ),
                      )
                      .toList(),
              onChanged: (v) {
                if (v != null) setState(() => _interest = v);
              },
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _govtId,
              decoration: const InputDecoration(
                labelText: 'PAN / KYC Reference (Optional)',
              ),
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _password,
              obscureText: true,
              decoration: const InputDecoration(
                labelText: 'Password (10+ chars, upper/lower/digit/symbol) *',
              ),
              validator: InputValidators.strongPassword,
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _confirm,
              obscureText: true,
              decoration: const InputDecoration(
                labelText: 'Confirm Password *',
              ),
              validator: (v) =>
                  v != _password.text ? 'Passwords do not match.' : null,
            ),
            const SizedBox(height: 8),
            SwitchListTile.adaptive(
              contentPadding: EdgeInsets.zero,
              title: const Text('Enable Email MFA on Sign In'),
              value: _mfa,
              onChanged: (v) => setState(() => _mfa = v),
            ),
            const SizedBox(height: 10),
            ElevatedButton(
              onPressed: _submit,
              child: const Text('Create Buyer Account'),
            ),
          ],
        ),
      ),
    );
  }
}

class _VendorRegisterTab extends StatefulWidget {
  final void Function(String email, String message) onRegistered;

  const _VendorRegisterTab({required this.onRegistered});

  @override
  State<_VendorRegisterTab> createState() => _VendorRegisterTabState();
}

class _VendorRegisterTabState extends State<_VendorRegisterTab> {
  final _formKey = GlobalKey<FormState>();
  final _company = TextEditingController();
  final _signatory = TextEditingController();
  final _email = TextEditingController();
  final _phone = TextEditingController();
  final _gstin = TextEditingController();
  final _rera = TextEditingController();
  final _cin = TextEditingController();
  final _address = TextEditingController();
  final _city = TextEditingController();
  final _state = TextEditingController();
  final _password = TextEditingController();
  final _confirm = TextEditingController();
  String _vendorType = 'Property Developer / Builder';
  String _vendorCategory = 'Residential Properties & Villas';
  bool _mfa = true;

  @override
  void dispose() {
    _company.dispose();
    _signatory.dispose();
    _email.dispose();
    _phone.dispose();
    _gstin.dispose();
    _rera.dispose();
    _cin.dispose();
    _address.dispose();
    _city.dispose();
    _state.dispose();
    _password.dispose();
    _confirm.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    try {
      final res = await context.read<AuthProvider>().registerVendor(
        companyName: _company.text,
        authorizedSignatory: _signatory.text,
        email: _email.text,
        phone: _phone.text,
        gstin: _gstin.text,
        password: _password.text,
        confirmPassword: _confirm.text,
        cinMsme: _cin.text,
        reraRegistration: _rera.text,
        vendorType: _vendorType,
        vendorCategory: _vendorCategory,
        businessAddress: _address.text,
        city: _city.text,
        state: _state.text,
        mfaEnabled: _mfa,
      );
      if (!mounted) return;
      widget.onRegistered(
        _email.text.trim(),
        res['message']?.toString() ??
            'Vendor application registered! Verify your email OTP, then await Admin approval.',
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      padding: const EdgeInsets.all(20),
      child: Form(
        key: _formKey,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: AppColors.gold.withValues(alpha: 0.12),
                borderRadius: BorderRadius.circular(12),
              ),
              child: const Text(
                'Note: Vendor & Mediator accounts remain in PENDING_APPROVAL until verified by Anuradha Construction Admin.',
                style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600),
              ),
            ),
            const SizedBox(height: 14),
            TextFormField(
              controller: _company,
              decoration: const InputDecoration(
                labelText: 'Company / Firm Name *',
              ),
              validator: (v) => InputValidators.requiredText(v, 'Company name'),
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _signatory,
              decoration: const InputDecoration(
                labelText: 'Authorized Signatory *',
              ),
              validator: (v) =>
                  InputValidators.requiredText(v, 'Authorized signatory'),
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _email,
              keyboardType: TextInputType.emailAddress,
              decoration: const InputDecoration(labelText: 'Official Email *'),
              validator: InputValidators.email,
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _phone,
              keyboardType: TextInputType.phone,
              decoration: const InputDecoration(labelText: 'Official Phone *'),
              validator: InputValidators.phone,
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _gstin,
              textCapitalization: TextCapitalization.characters,
              decoration: const InputDecoration(
                labelText: '15-Char GSTIN *',
                hintText: '29ABCDE1234F1Z5',
              ),
              validator: InputValidators.gstin,
            ),
            const SizedBox(height: 12),
            DropdownButtonFormField<String>(
              initialValue: _vendorType,
              isExpanded: true,
              decoration: const InputDecoration(labelText: 'Partner Role *'),
              items:
                  const [
                        'Property Developer / Builder',
                        'Individual Property Owner',
                        'Land & Venture Promoter',
                        'Commercial Property Owner',
                        'Authorized Channel Partner',
                      ]
                      .map(
                        (e) => DropdownMenuItem(
                          value: e,
                          child: Text(e, overflow: TextOverflow.ellipsis),
                        ),
                      )
                      .toList(),
              onChanged: (v) {
                if (v != null) setState(() => _vendorType = v);
              },
            ),
            const SizedBox(height: 12),
            DropdownButtonFormField<String>(
              initialValue: _vendorCategory,
              isExpanded: true,
              decoration: const InputDecoration(labelText: 'Specialization *'),
              items:
                  const [
                        'Residential Properties & Villas',
                        'Open Plots & Residential Ventures',
                        'Apartments & Flats',
                        'Commercial & Retail Spaces',
                        'Agricultural & Farmlands',
                      ]
                      .map(
                        (e) => DropdownMenuItem(
                          value: e,
                          child: Text(e, overflow: TextOverflow.ellipsis),
                        ),
                      )
                      .toList(),
              onChanged: (v) {
                if (v != null) setState(() => _vendorCategory = v);
              },
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: TextFormField(
                    controller: _rera,
                    decoration: const InputDecoration(labelText: 'RERA ID'),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: TextFormField(
                    controller: _cin,
                    decoration: const InputDecoration(labelText: 'CIN / MSME'),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _address,
              decoration: const InputDecoration(
                labelText: 'Registered Office Address',
              ),
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: TextFormField(
                    controller: _city,
                    decoration: const InputDecoration(labelText: 'City'),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: TextFormField(
                    controller: _state,
                    decoration: const InputDecoration(labelText: 'State'),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _password,
              obscureText: true,
              decoration: const InputDecoration(labelText: 'Strong Password *'),
              validator: InputValidators.strongPassword,
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _confirm,
              obscureText: true,
              decoration: const InputDecoration(
                labelText: 'Confirm Password *',
              ),
              validator: (v) =>
                  v != _password.text ? 'Passwords do not match.' : null,
            ),
            const SizedBox(height: 8),
            SwitchListTile.adaptive(
              contentPadding: EdgeInsets.zero,
              title: const Text('Enable Email MFA'),
              value: _mfa,
              onChanged: (v) => setState(() => _mfa = v),
            ),
            const SizedBox(height: 10),
            ElevatedButton(
              onPressed: _submit,
              child: const Text('Submit Vendor Registration'),
            ),
          ],
        ),
      ),
    );
  }
}

class _EmailOtpVerificationSheet extends StatefulWidget {
  final String email;
  final String? bannerMessage;
  final VoidCallback onVerified;

  const _EmailOtpVerificationSheet({
    required this.email,
    this.bannerMessage,
    required this.onVerified,
  });

  @override
  State<_EmailOtpVerificationSheet> createState() =>
      _EmailOtpVerificationSheetState();
}

class _EmailOtpVerificationSheetState
    extends State<_EmailOtpVerificationSheet> {
  final _otp = TextEditingController();
  late final TextEditingController _emailCtrl = TextEditingController(
    text: widget.email,
  );
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _otp.dispose();
    _emailCtrl.dispose();
    super.dispose();
  }

  Future<void> _verify() async {
    if (_otp.text.trim().length != 6) {
      setState(() => _error = 'Enter the 6-digit email verification code.');
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await context.read<AuthProvider>().verifyEmail(
        email: _emailCtrl.text,
        otp: _otp.text,
      );
      if (!mounted) return;
      Navigator.pop(context);
      widget.onVerified();
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.fromLTRB(
        20,
        8,
        20,
        MediaQuery.of(context).viewInsets.bottom + 24,
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            'Verify Your Email',
            style: Theme.of(
              context,
            ).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w800),
          ),
          if (widget.bannerMessage != null) ...[
            const SizedBox(height: 8),
            Text(widget.bannerMessage!, style: const TextStyle(fontSize: 13)),
          ],
          const SizedBox(height: 12),
          TextFormField(
            controller: _emailCtrl,
            decoration: const InputDecoration(labelText: 'Registered Email'),
          ),
          const SizedBox(height: 10),
          TextFormField(
            controller: _otp,
            keyboardType: TextInputType.number,
            maxLength: 6,
            decoration: const InputDecoration(labelText: '6-Digit Email OTP'),
          ),
          if (_error != null) ...[
            Text(_error!, style: const TextStyle(color: Colors.redAccent)),
            const SizedBox(height: 8),
          ],
          ElevatedButton(
            onPressed: _busy ? null : _verify,
            child: Text(_busy ? 'Verifying...' : 'Verify Email'),
          ),
        ],
      ),
    );
  }
}

class _ForgotPasswordSheet extends StatefulWidget {
  const _ForgotPasswordSheet();

  @override
  State<_ForgotPasswordSheet> createState() => _ForgotPasswordSheetState();
}

class _ForgotPasswordSheetState extends State<_ForgotPasswordSheet> {
  int _step = 0; // 0 = email, 1 = otp, 2 = new password
  final _email = TextEditingController();
  final _otp = TextEditingController();
  final _newPass = TextEditingController();
  final _confirmPass = TextEditingController();
  String? _resetToken;
  String? _error;
  bool _busy = false;

  @override
  void dispose() {
    _email.dispose();
    _otp.dispose();
    _newPass.dispose();
    _confirmPass.dispose();
    super.dispose();
  }

  Future<void> _sendOtp() async {
    final err = InputValidators.email(_email.text);
    if (err != null) {
      setState(() => _error = err);
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await context.read<AuthProvider>().forgotPasswordRequest(_email.text);
      if (!mounted) return;
      setState(() => _step = 1);
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _verifyOtp() async {
    if (_otp.text.trim().length != 6) {
      setState(() => _error = 'Enter the 6-digit OTP.');
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final res = await context.read<AuthProvider>().verifyResetOtp(
        email: _email.text,
        otp: _otp.text,
      );
      if (!mounted) return;
      setState(() {
        _resetToken = res['resetToken']?.toString();
        _step = 2;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _resetPassword() async {
    final pErr = InputValidators.strongPassword(_newPass.text);
    if (pErr != null) {
      setState(() => _error = pErr);
      return;
    }
    if (_newPass.text != _confirmPass.text) {
      setState(() => _error = 'Passwords do not match.');
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await context.read<AuthProvider>().resetPassword(
        resetToken: _resetToken ?? '',
        newPassword: _newPass.text,
        confirmNewPassword: _confirmPass.text,
      );
      if (!mounted) return;
      Navigator.pop(context);
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Password reset successfully.')),
      );
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.fromLTRB(
        20,
        8,
        20,
        MediaQuery.of(context).viewInsets.bottom + 24,
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            'Reset Password (Step ${_step + 1} of 3)',
            style: Theme.of(
              context,
            ).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w800),
          ),
          const SizedBox(height: 12),
          if (_step == 0) ...[
            TextField(
              controller: _email,
              keyboardType: TextInputType.emailAddress,
              decoration: const InputDecoration(
                labelText: 'Registered Email Address',
              ),
            ),
            const SizedBox(height: 12),
            ElevatedButton(
              onPressed: _busy ? null : _sendOtp,
              child: Text(_busy ? 'Sending...' : 'Send Reset OTP'),
            ),
          ] else if (_step == 1) ...[
            Text('Enter the 6-digit OTP sent to ${_email.text.trim()}.'),
            const SizedBox(height: 10),
            TextField(
              controller: _otp,
              keyboardType: TextInputType.number,
              maxLength: 6,
              decoration: const InputDecoration(labelText: '6-Digit OTP'),
            ),
            const SizedBox(height: 8),
            ElevatedButton(
              onPressed: _busy ? null : _verifyOtp,
              child: Text(_busy ? 'Checking...' : 'Verify OTP'),
            ),
          ] else ...[
            TextField(
              controller: _newPass,
              obscureText: true,
              decoration: const InputDecoration(labelText: 'New Password'),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: _confirmPass,
              obscureText: true,
              decoration: const InputDecoration(
                labelText: 'Confirm New Password',
              ),
            ),
            const SizedBox(height: 12),
            ElevatedButton(
              onPressed: _busy ? null : _resetPassword,
              child: Text(_busy ? 'Updating...' : 'Reset Password'),
            ),
          ],
          if (_error != null) ...[
            const SizedBox(height: 10),
            Text(_error!, style: const TextStyle(color: Colors.redAccent)),
          ],
        ],
      ),
    );
  }
}
