import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/config/app_config.dart';
import '../../core/utils/formatters.dart';
import '../../shared/models/marketplace_models.dart';
import '../../shared/models/property_model.dart';
import '../../shared/services/marketplace_service.dart';
import '../../shared/widgets/common_widgets.dart';
import '../../theme/app_theme.dart';
import '../properties/property_detail_screen.dart';

/// Unified Buyer Activity Hub: Wishlist, Enquiry Threads, Site Visit Appointments,
/// and Property Bookings with full interactive actions (reply, withdraw,
/// reschedule, cancel).
class UserActivityScreen extends StatefulWidget {
  const UserActivityScreen({super.key});

  @override
  State<UserActivityScreen> createState() => _UserActivityScreenState();
}

class _UserActivityScreenState extends State<UserActivityScreen>
    with SingleTickerProviderStateMixin {
  late final TabController _tabs;
  bool _loading = true;
  String? _error;
  List<PropertyItem> _wishlist = const [];
  List<EnquiryItem> _enquiries = const [];
  List<AppointmentItem> _appointments = const [];
  List<BookingItem> _bookings = const [];

  @override
  void initState() {
    super.initState();
    _tabs = TabController(length: 4, vsync: this);
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  @override
  void dispose() {
    _tabs.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    final s = context.read<MarketplaceService>();
    try {
      final results = await Future.wait([
        s.fetchWishlist(),
        s.fetchUserEnquiries(),
        s.fetchUserAppointments(),
        s.fetchUserBookings(),
      ]);
      if (!mounted) return;
      setState(() {
        _wishlist = results[0] as List<PropertyItem>;
        _enquiries = results[1] as List<EnquiryItem>;
        _appointments = results[2] as List<AppointmentItem>;
        _bookings = results[3] as List<BookingItem>;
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

  void _openEnquiryThread(EnquiryItem item) {
    final msgCtrl = TextEditingController();
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (ctx) => _EnquiryThreadSheet(
        enquiry: item,
        replyCtrl: msgCtrl,
        onChanged: _load,
      ),
    );
  }

  void _openRescheduleDialog(AppointmentItem item) {
    DateTime date =
        DateTime.tryParse(item.scheduledDate) ??
        DateTime.now().add(const Duration(days: 1));
    String slot = AppConfig.visitTimeSlots.contains(item.timeSlot)
        ? item.timeSlot
        : AppConfig.visitTimeSlots.first;

    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModal) {
          final dateStr =
              '${date.year}-${date.month.toString().padLeft(2, '0')}-${date.day.toString().padLeft(2, '0')}';
          return Padding(
            padding: const EdgeInsets.fromLTRB(20, 8, 20, 24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  'Reschedule Visit: ${item.propertyTitle}',
                  style: const TextStyle(
                    fontWeight: FontWeight.w800,
                    fontSize: 16,
                  ),
                ),
                const SizedBox(height: 12),
                OutlinedButton(
                  onPressed: () async {
                    final picked = await showDatePicker(
                      context: ctx,
                      initialDate: date,
                      firstDate: DateTime.now(),
                      lastDate: DateTime.now().add(const Duration(days: 90)),
                    );
                    if (picked != null) setModal(() => date = picked);
                  },
                  child: Text('Date: $dateStr'),
                ),
                const SizedBox(height: 10),
                DropdownButtonFormField<String>(
                  initialValue: slot,
                  decoration: const InputDecoration(labelText: 'Time Slot'),
                  items: AppConfig.visitTimeSlots
                      .map((s) => DropdownMenuItem(value: s, child: Text(s)))
                      .toList(),
                  onChanged: (v) {
                    if (v != null) setModal(() => slot = v);
                  },
                ),
                const SizedBox(height: 14),
                ElevatedButton(
                  onPressed: () async {
                    try {
                      await context
                          .read<MarketplaceService>()
                          .updateUserAppointment(
                            item.id,
                            action: 'RESCHEDULE',
                            scheduledDate: dateStr,
                            timeSlot: slot,
                          );
                      if (!ctx.mounted) return;
                      Navigator.pop(ctx);
                      _load();
                    } catch (e) {
                      if (!ctx.mounted) return;
                      ScaffoldMessenger.of(
                        ctx,
                      ).showSnackBar(SnackBar(content: Text(e.toString())));
                    }
                  },
                  child: const Text('Save New Schedule'),
                ),
              ],
            ),
          );
        },
      ),
    );
  }

  Future<void> _cancelAppointment(AppointmentItem item) async {
    try {
      await context.read<MarketplaceService>().updateUserAppointment(
        item.id,
        action: 'CANCEL',
        note: 'Cancelled by buyer from mobile app',
      );
      await _load();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  Future<void> _cancelBooking(BookingItem b) async {
    final reasonCtrl = TextEditingController();
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Cancel Booking Request?'),
        content: TextField(
          controller: reasonCtrl,
          decoration: const InputDecoration(labelText: 'Cancellation Reason'),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Keep'),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Cancel Booking'),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;
    try {
      await context.read<MarketplaceService>().cancelUserBooking(
        b.id,
        reasonCtrl.text.trim().isEmpty
            ? 'Buyer cancelled'
            : reasonCtrl.text.trim(),
      );
      await _load();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        TabBar(
          controller: _tabs,
          isScrollable: true,
          tabAlignment: TabAlignment.start,
          tabs: [
            Tab(text: 'Wishlist (${_wishlist.length})'),
            Tab(text: 'Enquiries (${_enquiries.length})'),
            Tab(text: 'Visits (${_appointments.length})'),
            Tab(text: 'Bookings (${_bookings.length})'),
          ],
        ),
        Expanded(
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
              : TabBarView(
                  controller: _tabs,
                  children: [
                    _buildWishlistTab(),
                    _buildEnquiriesTab(),
                    _buildVisitsTab(),
                    _buildBookingsTab(),
                  ],
                ),
        ),
      ],
    );
  }

  Widget _buildWishlistTab() {
    if (_wishlist.isEmpty) {
      return ListView(
        padding: const EdgeInsets.all(16),
        children: const [
          EmptyStateCard(
            icon: Icons.favorite_border_rounded,
            title: 'No Saved Homes Yet',
            message: 'Tap the heart icon on any listing to save it here.',
          ),
        ],
      );
    }
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView.separated(
        padding: const EdgeInsets.all(16),
        itemCount: _wishlist.length,
        separatorBuilder: (_, _) => const SizedBox(height: 10),
        itemBuilder: (_, idx) {
          final p = _wishlist[idx];
          return Card(
            child: ListTile(
              onTap: () => Navigator.of(context)
                  .push(
                    MaterialPageRoute<void>(
                      builder: (_) => PropertyDetailScreen(propertyId: p.id),
                    ),
                  )
                  .then((_) => _load()),
              leading: AuthenticatedNetworkImage(
                url: p.primaryImage,
                width: 64,
                height: 56,
              ),
              title: Text(
                p.title,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
              subtitle: Text(
                '${p.locality}, ${p.city} • ${Formatters.currency(p.totalPrice)}',
              ),
              trailing: IconButton(
                icon: const Icon(Icons.delete_outline, color: Colors.redAccent),
                onPressed: () async {
                  await context.read<MarketplaceService>().removeFromWishlist(
                    p.id,
                  );
                  _load();
                },
              ),
            ),
          );
        },
      ),
    );
  }

  Widget _buildEnquiriesTab() {
    if (_enquiries.isEmpty) {
      return ListView(
        padding: const EdgeInsets.all(16),
        children: const [
          EmptyStateCard(
            icon: Icons.chat_bubble_outline_rounded,
            title: 'No Active Enquiries',
            message:
                'Open any property listing to message the partner directly.',
          ),
        ],
      );
    }
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView.separated(
        padding: const EdgeInsets.all(16),
        itemCount: _enquiries.length,
        separatorBuilder: (_, _) => const SizedBox(height: 10),
        itemBuilder: (_, idx) {
          final e = _enquiries[idx];
          return Card(
            child: ListTile(
              onTap: () => _openEnquiryThread(e),
              title: Text(
                e.subject,
                style: const TextStyle(fontWeight: FontWeight.w700),
              ),
              subtitle: Text('${e.propertyTitle} • ${e.enquiryCode}'),
              trailing: StatusBadge(status: e.status),
            ),
          );
        },
      ),
    );
  }

  Widget _buildVisitsTab() {
    if (_appointments.isEmpty) {
      return ListView(
        padding: const EdgeInsets.all(16),
        children: const [
          EmptyStateCard(
            icon: Icons.event_busy_outlined,
            title: 'No Scheduled Site Visits',
            message:
                'Choose a date and time slot on a listing to schedule a tour.',
          ),
        ],
      );
    }
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView.separated(
        padding: const EdgeInsets.all(16),
        itemCount: _appointments.length,
        separatorBuilder: (_, _) => const SizedBox(height: 10),
        itemBuilder: (_, idx) {
          final a = _appointments[idx];
          final canAct = ![
            'CANCELLED',
            'COMPLETED',
            'REJECTED',
          ].contains(a.status.toUpperCase());
          return Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      StatusBadge(status: a.status),
                      const Spacer(),
                      Text(
                        a.appointmentCode,
                        style: const TextStyle(
                          fontSize: 11,
                          color: AppColors.textMuted,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Text(
                    a.propertyTitle,
                    style: const TextStyle(
                      fontWeight: FontWeight.w700,
                      fontSize: 15,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    '${Formatters.shortDate(a.scheduledDate)} • ${a.timeSlot}',
                    style: const TextStyle(color: AppColors.gold),
                  ),
                  if ((a.vendorResponseNote ?? '').isNotEmpty) ...[
                    const SizedBox(height: 4),
                    Text(
                      'Partner Note: ${a.vendorResponseNote}',
                      style: const TextStyle(fontSize: 12),
                    ),
                  ],
                  if (canAct) ...[
                    const SizedBox(height: 10),
                    Row(
                      children: [
                        OutlinedButton(
                          onPressed: () => _openRescheduleDialog(a),
                          child: const Text('Reschedule'),
                        ),
                        const SizedBox(width: 10),
                        TextButton(
                          onPressed: () => _cancelAppointment(a),
                          child: const Text(
                            'Cancel',
                            style: TextStyle(color: Colors.redAccent),
                          ),
                        ),
                      ],
                    ),
                  ],
                ],
              ),
            ),
          );
        },
      ),
    );
  }

  Widget _buildBookingsTab() {
    if (_bookings.isEmpty) {
      return ListView(
        padding: const EdgeInsets.all(16),
        children: const [
          EmptyStateCard(
            icon: Icons.key_off_outlined,
            title: 'No Property Bookings',
            message: 'Submit a reservation request from any verified property.',
          ),
        ],
      );
    }
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView.separated(
        padding: const EdgeInsets.all(16),
        itemCount: _bookings.length,
        separatorBuilder: (_, _) => const SizedBox(height: 10),
        itemBuilder: (_, idx) {
          final b = _bookings[idx];
          final canCancel = ![
            'CANCELLED',
            'COMPLETED',
          ].contains(b.status.toUpperCase());
          return Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      StatusBadge(status: b.status),
                      const SizedBox(width: 6),
                      StatusBadge(status: b.paymentStatus),
                      const Spacer(),
                      Text(
                        b.bookingCode,
                        style: const TextStyle(
                          fontSize: 11,
                          color: AppColors.textMuted,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Text(
                    b.propertyTitle,
                    style: const TextStyle(
                      fontWeight: FontWeight.w700,
                      fontSize: 15,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    'Value: ${Formatters.currency(b.bookingAmount)}${b.tokenAmount != null ? ' • Token: ${Formatters.currency(b.tokenAmount)}' : ''}',
                    style: const TextStyle(
                      color: AppColors.gold,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  if (canCancel)
                    Align(
                      alignment: Alignment.centerRight,
                      child: TextButton(
                        onPressed: () => _cancelBooking(b),
                        child: const Text(
                          'Cancel Reservation',
                          style: TextStyle(color: Colors.redAccent),
                        ),
                      ),
                    ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }
}

class _EnquiryThreadSheet extends StatefulWidget {
  final EnquiryItem enquiry;
  final TextEditingController replyCtrl;
  final VoidCallback onChanged;

  const _EnquiryThreadSheet({
    required this.enquiry,
    required this.replyCtrl,
    required this.onChanged,
  });

  @override
  State<_EnquiryThreadSheet> createState() => _EnquiryThreadSheetState();
}

class _EnquiryThreadSheetState extends State<_EnquiryThreadSheet> {
  bool _loading = true;
  bool _sending = false;
  List<EnquiryMessageItem> _messages = const [];

  @override
  void initState() {
    super.initState();
    _loadThread();
  }

  Future<void> _loadThread() async {
    setState(() => _loading = true);
    try {
      final list = await context
          .read<MarketplaceService>()
          .fetchUserEnquiryThread(widget.enquiry.id);
      if (!mounted) return;
      setState(() {
        _messages = list;
        _loading = false;
      });
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _sendReply() async {
    final text = widget.replyCtrl.text.trim();
    if (text.isEmpty) return;
    setState(() => _sending = true);
    try {
      await context.read<MarketplaceService>().replyUserEnquiry(
        widget.enquiry.id,
        text,
      );
      widget.replyCtrl.clear();
      await _loadThread();
      widget.onChanged();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text(e.toString())));
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.fromLTRB(
        16,
        8,
        16,
        MediaQuery.of(context).viewInsets.bottom + 20,
      ),
      child: SizedBox(
        height: 440,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    widget.enquiry.subject,
                    style: const TextStyle(
                      fontWeight: FontWeight.w800,
                      fontSize: 16,
                    ),
                  ),
                ),
                if (widget.enquiry.status != 'WITHDRAWN')
                  TextButton(
                    onPressed: () async {
                      await context.read<MarketplaceService>().withdrawEnquiry(
                        widget.enquiry.id,
                      );
                      if (!context.mounted) return;
                      Navigator.pop(context);
                      widget.onChanged();
                    },
                    child: const Text(
                      'Withdraw',
                      style: TextStyle(color: Colors.redAccent),
                    ),
                  ),
              ],
            ),
            const Divider(),
            Expanded(
              child: _loading
                  ? const Center(child: CircularProgressIndicator())
                  : ListView.builder(
                      itemCount: _messages.length,
                      itemBuilder: (_, idx) {
                        final m = _messages[idx];
                        final isMe = m.senderRole == 'customer';
                        return Align(
                          alignment: isMe
                              ? Alignment.centerRight
                              : Alignment.centerLeft,
                          child: Container(
                            margin: const EdgeInsets.only(bottom: 8),
                            padding: const EdgeInsets.all(10),
                            constraints: const BoxConstraints(maxWidth: 280),
                            decoration: BoxDecoration(
                              color: isMe
                                  ? AppColors.gold.withValues(alpha: 0.18)
                                  : AppColors.navyCard.withValues(alpha: 0.2),
                              borderRadius: BorderRadius.circular(12),
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  '${m.senderName} (${m.senderRole})',
                                  style: const TextStyle(
                                    fontSize: 10,
                                    fontWeight: FontWeight.w700,
                                    color: AppColors.textMuted,
                                  ),
                                ),
                                const SizedBox(height: 3),
                                Text(m.message),
                              ],
                            ),
                          ),
                        );
                      },
                    ),
            ),
            Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: widget.replyCtrl,
                    decoration: const InputDecoration(
                      hintText: 'Write a reply...',
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                IconButton.filled(
                  onPressed: _sending ? null : _sendReply,
                  icon: const Icon(Icons.send_rounded),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
