import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/utils/formatters.dart';
import '../../shared/services/marketplace_service.dart';
import '../../shared/widgets/common_widgets.dart';
import '../../theme/app_theme.dart';

/// Mediator Profile Detail screen backed by `/api/vendor/mediators/[id]`.
/// Strictly preserves backend contact-privacy rules and supports connection
/// actions as well as initiating Property Collaboration requests.
class MediatorDetailScreen extends StatefulWidget {
  final String userId;

  const MediatorDetailScreen({super.key, required this.userId});

  @override
  State<MediatorDetailScreen> createState() => _MediatorDetailScreenState();
}

class _MediatorDetailScreenState extends State<MediatorDetailScreen> {
  bool _loading = true;
  bool _acting = false;
  String? _error;
  Map<String, dynamic> _mediator = const {};

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final res = await context.read<MarketplaceService>().fetchMediatorDetail(
        widget.userId,
      );
      if (!mounted) return;
      final med =
          (res['mediator'] as Map?)?.map((k, v) => MapEntry(k.toString(), v)) ??
          const <String, dynamic>{};
      setState(() {
        _mediator = med;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.toString();
        _loading = false;
      });
    }
  }

  Future<void> _sendConnectionRequest() async {
    final msgCtrl = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Send Connection Request'),
        content: TextField(
          controller: msgCtrl,
          maxLines: 3,
          decoration: const InputDecoration(
            labelText: 'Introductory Note (Optional)',
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Send Request'),
          ),
        ],
      ),
    );
    if (ok != true || !mounted) return;

    setState(() => _acting = true);
    try {
      await context.read<MarketplaceService>().sendConnectionRequest(
        widget.userId,
        message: msgCtrl.text,
      );
      if (!mounted) return;
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(const SnackBar(content: Text('Connection request sent.')));
      await _load();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text(e.toString())));
    } finally {
      if (mounted) setState(() => _acting = false);
    }
  }

  Future<void> _actConnection(String connectionId, String action) async {
    setState(() => _acting = true);
    try {
      await context.read<MarketplaceService>().actOnConnection(
        connectionId,
        action,
      );
      await _load();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text(e.toString())));
    } finally {
      if (mounted) setState(() => _acting = false);
    }
  }

  void _openCollaborationRequest(Map property) {
    final formKey = GlobalKey<FormState>();
    final reqCtrl = TextEditingController();
    final budgetCtrl = TextEditingController();
    String purpose = 'Buyer Match';
    bool saving = false;

    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModal) => Padding(
          padding: EdgeInsets.fromLTRB(
            20,
            8,
            20,
            MediaQuery.of(ctx).viewInsets.bottom + 24,
          ),
          child: Form(
            key: formKey,
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(
                    'Request Property Collaboration',
                    style: Theme.of(ctx).textTheme.titleLarge?.copyWith(
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    property['title']?.toString() ?? '',
                    style: const TextStyle(
                      color: AppColors.gold,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: 12),
                  DropdownButtonFormField<String>(
                    initialValue: purpose,
                    decoration: const InputDecoration(labelText: 'Purpose'),
                    items:
                        const [
                              'Buyer Match',
                              'Joint Mandate',
                              'Site Tour Coordination',
                              'Bulk / NRI Mandate',
                            ]
                            .map(
                              (e) => DropdownMenuItem(value: e, child: Text(e)),
                            )
                            .toList(),
                    onChanged: (v) {
                      if (v != null) setModal(() => purpose = v);
                    },
                  ),
                  const SizedBox(height: 10),
                  TextFormField(
                    controller: reqCtrl,
                    maxLines: 3,
                    decoration: const InputDecoration(
                      labelText: 'Buyer Requirement (min 10 chars) *',
                    ),
                    validator: (v) => InputValidators.requiredText(
                      v,
                      'Buyer requirement',
                      min: 10,
                    ),
                  ),
                  const SizedBox(height: 10),
                  TextFormField(
                    controller: budgetCtrl,
                    decoration: const InputDecoration(
                      labelText: 'Buyer Budget Range (e.g. ₹2 Cr - ₹2.5 Cr)',
                    ),
                  ),
                  const SizedBox(height: 14),
                  ElevatedButton(
                    onPressed: saving
                        ? null
                        : () async {
                            if (!formKey.currentState!.validate()) return;
                            setModal(() => saving = true);
                            try {
                              await context
                                  .read<MarketplaceService>()
                                  .requestPropertyCollaboration(
                                    propertyId:
                                        property['id']?.toString() ?? '',
                                    purpose: purpose,
                                    buyerRequirement: reqCtrl.text,
                                    buyerBudgetRange: budgetCtrl.text,
                                  );
                              if (!ctx.mounted) return;
                              Navigator.pop(ctx);
                              if (!mounted) return;
                              ScaffoldMessenger.of(context).showSnackBar(
                                const SnackBar(
                                  content: Text(
                                    'Property collaboration request sent.',
                                  ),
                                ),
                              );
                            } catch (e) {
                              if (!ctx.mounted) return;
                              ScaffoldMessenger.of(ctx).showSnackBar(
                                SnackBar(content: Text(e.toString())),
                              );
                            } finally {
                              if (ctx.mounted) setModal(() => saving = false);
                            }
                          },
                    child: Text(
                      saving ? 'Submitting...' : 'Send Collaboration',
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final m = _mediator;
    final contact = (m['contactInfo'] as Map?) ?? const {};
    final email = contact['email']?.toString();
    final phone = contact['phone']?.toString();
    final address = contact['businessAddress']?.toString();
    final unlockedReason =
        contact['unlockedReason']?.toString() ??
        'Locked until partner privacy authorization is met.';
    final hasContact = email != null || phone != null;

    final specs = (m['specializations'] as List?) ?? const [];
    final locs = (m['workingLocations'] as List?) ?? const [];
    final listings = (m['publicListings'] as List?) ?? const [];
    final connStatus = m['connectionStatus']?.toString() ?? 'CONNECT';
    final connId = m['connectionId']?.toString();

    return Scaffold(
      appBar: AppBar(
        title: Text(m['displayName']?.toString() ?? 'Mediator Profile'),
      ),
      body: SafeArea(
        child: _loading
            ? const Padding(
                padding: EdgeInsets.all(16),
                child: SkeletonListPlaceholder(count: 3),
              )
            : _error != null
            ? Padding(
                padding: const EdgeInsets.all(16),
                child: ErrorRetryCard(message: _error!, onRetry: _load),
              )
            : RefreshIndicator(
                onRefresh: _load,
                child: ListView(
                  padding: const EdgeInsets.fromLTRB(16, 12, 16, 32),
                  children: [
                    Card(
                      child: Padding(
                        padding: const EdgeInsets.all(16),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                StatusBadge(status: connStatus),
                                const SizedBox(width: 8),
                                if (m['identityVerified'] == true)
                                  const StatusBadge(status: 'VERIFIED'),
                                const Spacer(),
                                Text(
                                  m['mediatorCode']?.toString() ?? '',
                                  style: const TextStyle(
                                    fontSize: 11,
                                    color: AppColors.textMuted,
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 10),
                            Text(
                              m['displayName']?.toString() ?? '',
                              style: Theme.of(context).textTheme.titleLarge
                                  ?.copyWith(fontWeight: FontWeight.w800),
                            ),
                            Text(
                              '${m['companyName'] ?? ''} • ${m['vendorType'] ?? ''}',
                              style: const TextStyle(
                                color: AppColors.gold,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                            const SizedBox(height: 8),
                            if ((m['bio']?.toString() ?? '').isNotEmpty)
                              Text(m['bio']!.toString()),
                            const SizedBox(height: 12),
                            _buildConnectionControls(connStatus, connId),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 12),
                    Card(
                      child: Padding(
                        padding: const EdgeInsets.all(16),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text(
                              'CONTACT PRIVACY VAULT',
                              style: TextStyle(
                                fontSize: 11,
                                color: AppColors.textMuted,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            const SizedBox(height: 8),
                            if (hasContact) ...[
                              if (email != null) Text('Email: $email'),
                              if (phone != null) Text('Phone: $phone'),
                              if (address != null && address.isNotEmpty)
                                Text('Office: $address'),
                            ] else
                              Row(
                                children: [
                                  const Icon(
                                    Icons.lock_outline_rounded,
                                    size: 18,
                                    color: AppColors.gold,
                                  ),
                                  const SizedBox(width: 8),
                                  Expanded(
                                    child: Text(
                                      unlockedReason,
                                      style: const TextStyle(fontSize: 13),
                                    ),
                                  ),
                                ],
                              ),
                          ],
                        ),
                      ),
                    ),
                    if (locs.isNotEmpty) ...[
                      const SizedBox(height: 12),
                      Card(
                        child: Padding(
                          padding: const EdgeInsets.all(16),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text(
                                'Working Locations',
                                style: TextStyle(
                                  fontWeight: FontWeight.w800,
                                  fontSize: 15,
                                ),
                              ),
                              const SizedBox(height: 8),
                              Wrap(
                                spacing: 8,
                                runSpacing: 8,
                                children: locs
                                    .whereType<Map>()
                                    .map(
                                      (l) => Chip(
                                        label: Text(
                                          '${l['area'] ?? ''}, ${l['city'] ?? ''}',
                                          style: const TextStyle(fontSize: 12),
                                        ),
                                        visualDensity: VisualDensity.compact,
                                      ),
                                    )
                                    .toList(),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ],
                    if (specs.isNotEmpty) ...[
                      const SizedBox(height: 12),
                      Wrap(
                        spacing: 8,
                        runSpacing: 6,
                        children: specs
                            .map((s) => Chip(label: Text(s.toString())))
                            .toList(),
                      ),
                    ],
                    const SizedBox(height: 16),
                    Text(
                      'Active Listings (${listings.length})',
                      style: Theme.of(context).textTheme.titleMedium?.copyWith(
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    const SizedBox(height: 8),
                    if (listings.isEmpty)
                      const EmptyStateCard(
                        icon: Icons.apartment_outlined,
                        title: 'No Public Listings',
                        message:
                            'This mediator currently has no published properties open for mandate matching.',
                      )
                    else
                      ...listings.whereType<Map>().map(
                        (p) => Padding(
                          padding: const EdgeInsets.only(bottom: 10),
                          child: Card(
                            child: Padding(
                              padding: const EdgeInsets.all(14),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    p['title']?.toString() ?? '',
                                    style: const TextStyle(
                                      fontWeight: FontWeight.w800,
                                      fontSize: 15,
                                    ),
                                  ),
                                  const SizedBox(height: 4),
                                  Text(
                                    '${p['locality'] ?? ''}, ${p['city'] ?? ''} • ${Formatters.currency(num.tryParse(p['total_price']?.toString() ?? '') ?? 0)}',
                                    style: const TextStyle(
                                      color: AppColors.gold,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                  const SizedBox(height: 10),
                                  ElevatedButton.icon(
                                    onPressed: () =>
                                        _openCollaborationRequest(p),
                                    icon: const Icon(
                                      Icons.handshake_outlined,
                                      size: 18,
                                    ),
                                    label: const Text('Request Collaboration'),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),
                      ),
                  ],
                ),
              ),
      ),
    );
  }

  Widget _buildConnectionControls(String status, String? connId) {
    if (status == 'CONNECTED' && connId != null) {
      return OutlinedButton.icon(
        onPressed: _acting ? null : () => _actConnection(connId, 'REMOVE'),
        icon: const Icon(Icons.link_off_rounded, color: Colors.redAccent),
        label: const Text(
          'Remove Connection',
          style: TextStyle(color: Colors.redAccent),
        ),
      );
    }
    if (status == 'REQUEST_SENT' && connId != null) {
      return OutlinedButton(
        onPressed: _acting ? null : () => _actConnection(connId, 'CANCEL'),
        child: const Text('Cancel Pending Request'),
      );
    }
    if (status == 'ACCEPT_REJECT' && connId != null) {
      return Row(
        children: [
          ElevatedButton(
            onPressed: _acting ? null : () => _actConnection(connId, 'ACCEPT'),
            child: const Text('Accept'),
          ),
          const SizedBox(width: 8),
          OutlinedButton(
            onPressed: _acting ? null : () => _actConnection(connId, 'REJECT'),
            child: const Text('Reject'),
          ),
        ],
      );
    }
    return ElevatedButton.icon(
      onPressed: _acting ? null : _sendConnectionRequest,
      icon: const Icon(Icons.person_add_alt_1_rounded, size: 18),
      label: const Text('Connect with Mediator'),
    );
  }
}
