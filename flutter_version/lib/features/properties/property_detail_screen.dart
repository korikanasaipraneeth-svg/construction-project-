import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../core/config/app_config.dart';
import '../../core/utils/formatters.dart';
import '../../shared/models/property_model.dart';
import '../../shared/services/auth_provider.dart';
import '../../shared/services/marketplace_service.dart';
import '../../shared/widgets/common_widgets.dart';
import '../../theme/app_theme.dart';
import '../authentication/auth_screen.dart';

/// Full property detail screen with image gallery, architectural specs,
/// amenities, GPS map link, Wishlist save, Send Enquiry, Schedule Site Visit,
/// and Request Booking flows.
class PropertyDetailScreen extends StatefulWidget {
  final String propertyId;

  const PropertyDetailScreen({super.key, required this.propertyId});

  @override
  State<PropertyDetailScreen> createState() => _PropertyDetailScreenState();
}

class _PropertyDetailScreenState extends State<PropertyDetailScreen> {
  bool _loading = true;
  String? _error;
  PropertyItem? _property;
  int _galleryIdx = 0;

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
      final p = await context.read<MarketplaceService>().fetchPropertyDetail(
        widget.propertyId,
      );
      if (!mounted) return;
      setState(() {
        _property = p;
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

  bool _requireAuth() {
    final auth = context.read<AuthProvider>();
    if (auth.isAuthenticated) return true;
    Navigator.of(
      context,
    ).push(MaterialPageRoute<void>(builder: (_) => const AuthScreen()));
    return false;
  }

  Future<void> _toggleWishlist() async {
    if (!_requireAuth() || _property == null) return;
    final service = context.read<MarketplaceService>();
    try {
      if (_property!.inWishlist) {
        await service.removeFromWishlist(_property!.id);
      } else {
        await service.addToWishlist(_property!.id);
      }
      await _load();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  void _openEnquirySheet(PropertyItem p) {
    if (!_requireAuth()) return;
    final formKey = GlobalKey<FormState>();
    final subject = TextEditingController(text: 'Enquiry about ${p.title}');
    final message = TextEditingController();
    bool busy = false;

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
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  'Send Enquiry to ${p.vendorCompany.isNotEmpty ? p.vendorCompany : p.vendorName}',
                  style: Theme.of(ctx).textTheme.titleMedium?.copyWith(
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: 12),
                TextFormField(
                  controller: subject,
                  decoration: const InputDecoration(labelText: 'Subject *'),
                  validator: (v) =>
                      InputValidators.requiredText(v, 'Subject', min: 4),
                ),
                const SizedBox(height: 10),
                TextFormField(
                  controller: message,
                  maxLines: 4,
                  decoration: const InputDecoration(
                    labelText: 'Your Message *',
                  ),
                  validator: (v) =>
                      InputValidators.requiredText(v, 'Message', min: 8),
                ),
                const SizedBox(height: 14),
                ElevatedButton(
                  onPressed: busy
                      ? null
                      : () async {
                          if (!formKey.currentState!.validate()) return;
                          setModal(() => busy = true);
                          try {
                            await context
                                .read<MarketplaceService>()
                                .createEnquiry(
                                  propertyId: p.id,
                                  subject: subject.text,
                                  message: message.text,
                                );
                            if (!ctx.mounted) return;
                            Navigator.pop(ctx);
                            if (!mounted) return;
                            ScaffoldMessenger.of(context).showSnackBar(
                              const SnackBar(
                                content: Text('Enquiry sent to partner.'),
                              ),
                            );
                          } catch (e) {
                            if (!ctx.mounted) return;
                            ScaffoldMessenger.of(ctx).showSnackBar(
                              SnackBar(content: Text(e.toString())),
                            );
                          } finally {
                            if (ctx.mounted) setModal(() => busy = false);
                          }
                        },
                  child: Text(busy ? 'Sending...' : 'Send Enquiry'),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  void _openVisitSheet(PropertyItem p) {
    if (!_requireAuth()) return;
    DateTime selectedDate = DateTime.now().add(const Duration(days: 1));
    String selectedSlot = AppConfig.visitTimeSlots.first;
    final notes = TextEditingController();
    bool busy = false;

    String isoDate(DateTime d) =>
        '${d.year}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';

    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModal) {
          final dateStr = isoDate(selectedDate);
          final bookedForDate = p.bookedSlots
              .where((s) => (s['scheduled_date'] ?? '').startsWith(dateStr))
              .map((s) => s['time_slot'] ?? '')
              .toSet();

          return Padding(
            padding: EdgeInsets.fromLTRB(
              20,
              8,
              20,
              MediaQuery.of(ctx).viewInsets.bottom + 24,
            ),
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(
                    'Schedule Site Visit',
                    style: Theme.of(ctx).textTheme.titleLarge?.copyWith(
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  const SizedBox(height: 12),
                  OutlinedButton.icon(
                    onPressed: () async {
                      final picked = await showDatePicker(
                        context: ctx,
                        initialDate: selectedDate,
                        firstDate: DateTime.now(),
                        lastDate: DateTime.now().add(const Duration(days: 90)),
                      );
                      if (picked != null) {
                        setModal(() => selectedDate = picked);
                      }
                    },
                    icon: const Icon(Icons.calendar_today_rounded),
                    label: Text('Visit Date: $dateStr'),
                  ),
                  const SizedBox(height: 12),
                  const Text(
                    'Select Available Time Slot',
                    style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13),
                  ),
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: AppConfig.visitTimeSlots.map((slot) {
                      final taken = bookedForDate.contains(slot);
                      return ChoiceChip(
                        label: Text(taken ? '$slot (Booked)' : slot),
                        selected: selectedSlot == slot && !taken,
                        onSelected: taken
                            ? null
                            : (_) => setModal(() => selectedSlot = slot),
                      );
                    }).toList(),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: notes,
                    maxLines: 2,
                    decoration: const InputDecoration(
                      labelText: 'Notes for Site Coordinator',
                    ),
                  ),
                  const SizedBox(height: 14),
                  ElevatedButton(
                    onPressed: busy
                        ? null
                        : () async {
                            setModal(() => busy = true);
                            try {
                              await context
                                  .read<MarketplaceService>()
                                  .bookAppointment(
                                    propertyId: p.id,
                                    scheduledDate: dateStr,
                                    timeSlot: selectedSlot,
                                    visitMessage: notes.text,
                                  );
                              if (!ctx.mounted) return;
                              Navigator.pop(ctx);
                              if (!mounted) return;
                              ScaffoldMessenger.of(context).showSnackBar(
                                const SnackBar(
                                  content: Text('Site visit requested.'),
                                ),
                              );
                              _load();
                            } catch (e) {
                              if (!ctx.mounted) return;
                              ScaffoldMessenger.of(ctx).showSnackBar(
                                SnackBar(content: Text(e.toString())),
                              );
                            } finally {
                              if (ctx.mounted) setModal(() => busy = false);
                            }
                          },
                    child: Text(busy ? 'Booking...' : 'Confirm Site Visit'),
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }

  void _openBookingSheet(PropertyItem p) {
    if (!_requireAuth()) return;
    final tokenCtrl = TextEditingController();
    final notesCtrl = TextEditingController();
    bool busy = false;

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
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                'Request Property Reservation',
                style: Theme.of(
                  ctx,
                ).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w800),
              ),
              const SizedBox(height: 6),
              Text(
                'Total Value: ${Formatters.currency(p.totalPrice)}',
                style: const TextStyle(
                  color: AppColors.gold,
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: tokenCtrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(
                  labelText: 'Proposed Token Amount (₹, Optional)',
                ),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: notesCtrl,
                maxLines: 3,
                decoration: const InputDecoration(
                  labelText: 'Financing / Payment Terms Note',
                ),
              ),
              const SizedBox(height: 14),
              ElevatedButton(
                onPressed: busy
                    ? null
                    : () async {
                        setModal(() => busy = true);
                        try {
                          final token = double.tryParse(tokenCtrl.text.trim());
                          await context
                              .read<MarketplaceService>()
                              .createBooking(
                                propertyId: p.id,
                                tokenAmount: token,
                                buyerNotes: notesCtrl.text,
                              );
                          if (!ctx.mounted) return;
                          Navigator.pop(ctx);
                          if (!mounted) return;
                          ScaffoldMessenger.of(context).showSnackBar(
                            const SnackBar(
                              content: Text(
                                'Booking reservation submitted for verification.',
                              ),
                            ),
                          );
                        } catch (e) {
                          if (!ctx.mounted) return;
                          ScaffoldMessenger.of(
                            ctx,
                          ).showSnackBar(SnackBar(content: Text(e.toString())));
                        } finally {
                          if (ctx.mounted) setModal(() => busy = false);
                        }
                      },
                child: Text(busy ? 'Submitting...' : 'Submit Booking Request'),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _openMaps(PropertyItem p) async {
    final uri = (p.latitude != null && p.longitude != null)
        ? Uri.parse('https://maps.google.com/?q=${p.latitude},${p.longitude}')
        : Uri.parse(
            'https://maps.google.com/?q=${Uri.encodeComponent("${p.locality}, ${p.city}, ${p.state}")}',
          );
    await launchUrl(uri, mode: LaunchMode.externalApplication);
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    final isCustomerOrGuest = auth.user == null || auth.user!.isCustomer;

    return Scaffold(
      appBar: AppBar(
        title: Text(_property?.title ?? 'Property Details'),
        actions: [
          if (_property != null)
            IconButton(
              onPressed: _toggleWishlist,
              icon: Icon(
                _property!.inWishlist
                    ? Icons.favorite_rounded
                    : Icons.favorite_border_rounded,
                color: _property!.inWishlist ? Colors.redAccent : null,
              ),
            ),
        ],
      ),
      body: _loading
          ? const Padding(
              padding: EdgeInsets.all(16),
              child: SkeletonListPlaceholder(count: 3),
            )
          : _error != null || _property == null
          ? Padding(
              padding: const EdgeInsets.all(16),
              child: ErrorRetryCard(
                message: _error ?? 'Property unavailable.',
                onRetry: _load,
              ),
            )
          : _buildDetailBody(_property!, isCustomerOrGuest),
    );
  }

  Widget _buildDetailBody(PropertyItem p, bool showBuyerActions) {
    final images = p.media
        .where((m) => m.mediaType.toUpperCase() == 'IMAGE')
        .map((m) => m.url)
        .toList();
    if (images.isEmpty && (p.primaryImage ?? '').isNotEmpty) {
      images.add(p.primaryImage!);
    }

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 36),
        children: [
          SizedBox(
            height: 230,
            child: images.isEmpty
                ? const AuthenticatedNetworkImage(url: null, height: 230)
                : Stack(
                    children: [
                      PageView.builder(
                        itemCount: images.length,
                        onPageChanged: (i) => setState(() => _galleryIdx = i),
                        itemBuilder: (_, idx) => AuthenticatedNetworkImage(
                          url: images[idx],
                          height: 230,
                        ),
                      ),
                      if (images.length > 1)
                        Positioned(
                          bottom: 10,
                          right: 12,
                          child: Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 10,
                              vertical: 4,
                            ),
                            decoration: BoxDecoration(
                              color: Colors.black.withValues(alpha: 0.65),
                              borderRadius: BorderRadius.circular(999),
                            ),
                            child: Text(
                              '${_galleryIdx + 1}/${images.length}',
                              style: const TextStyle(
                                color: Colors.white,
                                fontSize: 12,
                              ),
                            ),
                          ),
                        ),
                    ],
                  ),
          ),
          const SizedBox(height: 16),
          Wrap(
            spacing: 8,
            runSpacing: 6,
            children: [
              StatusBadge(status: p.listingPurpose),
              StatusBadge(status: p.status),
              Chip(
                label: Text(p.category),
                visualDensity: VisualDensity.compact,
              ),
            ],
          ),
          const SizedBox(height: 10),
          Text(
            p.title,
            style: Theme.of(
              context,
            ).textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w800),
          ),
          const SizedBox(height: 4),
          Text(
            '${p.locality}, ${p.city}, ${p.state} • Code: ${p.propertyCode}',
            style: const TextStyle(color: AppColors.textMuted),
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Text(
                Formatters.currency(p.totalPrice),
                style: const TextStyle(
                  fontSize: 24,
                  fontWeight: FontWeight.w900,
                  color: AppColors.gold,
                ),
              ),
              const SizedBox(width: 10),
              if (p.negotiable)
                const Text(
                  '(Negotiable)',
                  style: TextStyle(color: AppColors.teal, fontSize: 12),
                ),
            ],
          ),
          const SizedBox(height: 16),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Wrap(
                spacing: 20,
                runSpacing: 12,
                children: [
                  _SpecTile(
                    'Area',
                    '${p.totalArea.toStringAsFixed(0)} ${p.areaUnit}',
                  ),
                  if (p.bedrooms != null)
                    _SpecTile('Bedrooms', '${p.bedrooms}'),
                  if (p.bathrooms != null)
                    _SpecTile('Bathrooms', '${p.bathrooms}'),
                  if (p.facing != null && p.facing!.isNotEmpty)
                    _SpecTile('Facing', p.facing!),
                  if (p.constructionStatus != null &&
                      p.constructionStatus!.isNotEmpty)
                    _SpecTile('Stage', p.constructionStatus!),
                  _SpecTile('Views', '${p.viewsCount}'),
                ],
              ),
            ),
          ),
          const SizedBox(height: 16),
          Text(
            'Architectural Description',
            style: Theme.of(
              context,
            ).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w800),
          ),
          const SizedBox(height: 6),
          Text(p.description, style: const TextStyle(height: 1.5)),
          if (p.amenities.isNotEmpty) ...[
            const SizedBox(height: 16),
            Text(
              'Amenities & Specifications',
              style: Theme.of(
                context,
              ).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w800),
            ),
            const SizedBox(height: 8),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: p.amenities
                  .map(
                    (a) => Chip(
                      label: Text(a, style: const TextStyle(fontSize: 12)),
                      visualDensity: VisualDensity.compact,
                    ),
                  )
                  .toList(),
            ),
          ],
          const SizedBox(height: 16),
          Card(
            child: ListTile(
              leading: const CircleAvatar(
                backgroundColor: AppColors.navyCard,
                child: Icon(Icons.verified_outlined, color: AppColors.gold),
              ),
              title: Text(
                p.vendorCompany.isNotEmpty ? p.vendorCompany : p.vendorName,
                style: const TextStyle(fontWeight: FontWeight.w700),
              ),
              subtitle: Text(
                '${p.vendorType ?? 'Verified Partner'}${p.vendorRera != null && p.vendorRera!.isNotEmpty ? ' • RERA: ${p.vendorRera}' : ''}',
              ),
              trailing: IconButton(
                tooltip: 'Open Location on Maps',
                onPressed: () => _openMaps(p),
                icon: const Icon(Icons.map_outlined, color: AppColors.teal),
              ),
            ),
          ),
          if (showBuyerActions) ...[
            const SizedBox(height: 20),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: () => _openEnquirySheet(p),
                    icon: const Icon(Icons.chat_bubble_outline, size: 18),
                    label: const Text('Enquire'),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: () => _openVisitSheet(p),
                    icon: const Icon(Icons.event_available_outlined, size: 18),
                    label: const Text('Site Visit'),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton.icon(
                onPressed: () => _openBookingSheet(p),
                icon: const Icon(Icons.key_rounded, size: 18),
                label: const Text('Request Property Booking'),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _SpecTile extends StatelessWidget {
  final String label;
  final String value;

  const _SpecTile(this.label, this.value);

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: 96,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label.toUpperCase(),
            style: const TextStyle(
              fontSize: 10,
              color: AppColors.textMuted,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 3),
          Text(
            value,
            style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 14),
          ),
        ],
      ),
    );
  }
}
