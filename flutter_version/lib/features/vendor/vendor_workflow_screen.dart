import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/utils/formatters.dart';
import '../../shared/models/marketplace_models.dart';
import '../../shared/services/marketplace_service.dart';
import '../../shared/widgets/common_widgets.dart';
import '../../theme/app_theme.dart';

/// Approved Vendor Workflow Hub: Buyer Leads CRM, Site Visit Approvals,
/// and Property Bookings progression.
class VendorWorkflowScreen extends StatefulWidget {
  const VendorWorkflowScreen({super.key});

  @override
  State<VendorWorkflowScreen> createState() => _VendorWorkflowScreenState();
}

class _VendorWorkflowScreenState extends State<VendorWorkflowScreen>
    with SingleTickerProviderStateMixin {
  late final TabController _tabs;
  bool _loading = true;
  String? _error;
  List<LeadItem> _leads = const [];
  List<AppointmentItem> _appointments = const [];
  List<BookingItem> _bookings = const [];

  @override
  void initState() {
    super.initState();
    _tabs = TabController(length: 3, vsync: this);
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
        s.fetchVendorLeads(),
        s.fetchVendorAppointments(),
        s.fetchVendorBookings(),
      ]);
      if (!mounted) return;
      setState(() {
        _leads = results[0] as List<LeadItem>;
        _appointments = results[1] as List<AppointmentItem>;
        _bookings = results[2] as List<BookingItem>;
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

  void _openLeadSheet(LeadItem lead) {
    String status = lead.status;
    String priority = lead.priority;
    final noteCtrl = TextEditingController(text: lead.internalNotes ?? '');
    final replyCtrl = TextEditingController();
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
          child: SingleChildScrollView(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  '${lead.customerName} (${lead.leadCode})',
                  style: const TextStyle(
                    fontWeight: FontWeight.w800,
                    fontSize: 17,
                  ),
                ),
                Text(
                  '${lead.propertyTitle} • ${lead.customerPhone ?? lead.customerEmail ?? ''}',
                  style: const TextStyle(
                    fontSize: 12,
                    color: AppColors.textMuted,
                  ),
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: DropdownButtonFormField<String>(
                        initialValue: status,
                        decoration: const InputDecoration(labelText: 'Stage'),
                        items:
                            const [
                                  'NEW',
                                  'CONTACTED',
                                  'SITE_VISIT',
                                  'NEGOTIATION',
                                  'WON',
                                  'LOST',
                                ]
                                .map(
                                  (s) => DropdownMenuItem(
                                    value: s,
                                    child: Text(s),
                                  ),
                                )
                                .toList(),
                        onChanged: (v) {
                          if (v != null) setModal(() => status = v);
                        },
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: DropdownButtonFormField<String>(
                        initialValue: priority,
                        decoration: const InputDecoration(
                          labelText: 'Priority',
                        ),
                        items: const ['LOW', 'MEDIUM', 'HIGH']
                            .map(
                              (p) => DropdownMenuItem(value: p, child: Text(p)),
                            )
                            .toList(),
                        onChanged: (v) {
                          if (v != null) setModal(() => priority = v);
                        },
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: noteCtrl,
                  maxLines: 2,
                  decoration: const InputDecoration(
                    labelText: 'Internal CRM Notes',
                  ),
                ),
                const SizedBox(height: 10),
                OutlinedButton(
                  onPressed: busy
                      ? null
                      : () async {
                          setModal(() => busy = true);
                          try {
                            await context
                                .read<MarketplaceService>()
                                .updateVendorLead(lead.id, {
                                  'status': status,
                                  'priority': priority,
                                  'internalNotes': noteCtrl.text.trim(),
                                });
                            if (!ctx.mounted) return;
                            Navigator.pop(ctx);
                            _load();
                          } finally {
                            if (ctx.mounted) setModal(() => busy = false);
                          }
                        },
                  child: const Text('Update Lead CRM'),
                ),
                const Divider(height: 22),
                TextField(
                  controller: replyCtrl,
                  maxLines: 2,
                  decoration: const InputDecoration(
                    labelText: 'Reply to Buyer Enquiry Thread',
                  ),
                ),
                const SizedBox(height: 10),
                ElevatedButton(
                  onPressed: busy
                      ? null
                      : () async {
                          if (replyCtrl.text.trim().isEmpty) return;
                          setModal(() => busy = true);
                          try {
                            await context
                                .read<MarketplaceService>()
                                .replyVendorLead(lead.id, replyCtrl.text);
                            if (!ctx.mounted) return;
                            Navigator.pop(ctx);
                            if (!mounted) return;
                            ScaffoldMessenger.of(context).showSnackBar(
                              const SnackBar(
                                content: Text('Reply sent to buyer.'),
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
                  child: const Text('Send Buyer Reply'),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Future<void> _actVisit(AppointmentItem a, String action) async {
    try {
      await context.read<MarketplaceService>().actOnVendorAppointment(
        a.id,
        action: action,
      );
      await _load();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  Future<void> _updateBooking(BookingItem b, String status) async {
    try {
      await context.read<MarketplaceService>().updateVendorBookingStatus(
        b.id,
        status,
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
          tabs: [
            Tab(text: 'Leads (${_leads.length})'),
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
                    _buildLeadsTab(),
                    _buildVisitsTab(),
                    _buildBookingsTab(),
                  ],
                ),
        ),
      ],
    );
  }

  Widget _buildLeadsTab() {
    if (_leads.isEmpty) {
      return ListView(
        padding: const EdgeInsets.all(16),
        children: const [
          EmptyStateCard(
            icon: Icons.inbox_outlined,
            title: 'No Buyer Leads Yet',
            message: 'Incoming property enquiries generate CRM leads here.',
          ),
        ],
      );
    }
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView.separated(
        padding: const EdgeInsets.all(16),
        itemCount: _leads.length,
        separatorBuilder: (_, _) => const SizedBox(height: 10),
        itemBuilder: (_, idx) {
          final l = _leads[idx];
          return Card(
            child: ListTile(
              onTap: () => _openLeadSheet(l),
              title: Text(
                '${l.customerName} • ${l.propertyTitle}',
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(fontWeight: FontWeight.w700),
              ),
              subtitle: Text('${l.leadCode} • Priority: ${l.priority}'),
              trailing: StatusBadge(status: l.status),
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
            icon: Icons.event_available_outlined,
            title: 'No Site Visit Requests',
            message: 'Buyers requesting property tours appear here.',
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
                    style: const TextStyle(fontWeight: FontWeight.w800),
                  ),
                  Text(
                    'Buyer: ${a.buyerName ?? 'Buyer'} • ${Formatters.shortDate(a.scheduledDate)} (${a.timeSlot})',
                    style: const TextStyle(fontSize: 12),
                  ),
                  const SizedBox(height: 10),
                  Wrap(
                    spacing: 8,
                    children: [
                      if (a.status == 'REQUESTED' || a.status == 'RESCHEDULED')
                        ElevatedButton(
                          onPressed: () => _actVisit(a, 'CONFIRM'),
                          child: const Text('Confirm'),
                        ),
                      if (a.status == 'CONFIRMED')
                        ElevatedButton(
                          onPressed: () => _actVisit(a, 'COMPLETE'),
                          child: const Text('Complete'),
                        ),
                      if (a.status == 'CONFIRMED')
                        OutlinedButton(
                          onPressed: () => _actVisit(a, 'NO_SHOW'),
                          child: const Text('No Show'),
                        ),
                      if (a.status == 'REQUESTED')
                        TextButton(
                          onPressed: () => _actVisit(a, 'REJECT'),
                          child: const Text(
                            'Reject',
                            style: TextStyle(color: Colors.redAccent),
                          ),
                        ),
                    ],
                  ),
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
            icon: Icons.key_outlined,
            title: 'No Property Bookings',
            message: 'Reservation requests from buyers appear here.',
          ),
        ],
      );
    }
    const bookingStatuses = [
      'REQUESTED',
      'CONFIRMED',
      'COMPLETED',
      'CANCELLED',
    ];
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView.separated(
        padding: const EdgeInsets.all(16),
        itemCount: _bookings.length,
        separatorBuilder: (_, _) => const SizedBox(height: 10),
        itemBuilder: (_, idx) {
          final b = _bookings[idx];
          return Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      StatusBadge(status: b.status),
                      const SizedBox(width: 8),
                      StatusBadge(status: b.paymentStatus),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Text(
                    b.propertyTitle,
                    style: const TextStyle(fontWeight: FontWeight.w800),
                  ),
                  Text(
                    'Buyer: ${b.buyerName ?? 'Buyer'} • ${Formatters.currency(b.bookingAmount)}',
                    style: const TextStyle(color: AppColors.gold),
                  ),
                  const SizedBox(height: 10),
                  DropdownButtonFormField<String>(
                    initialValue: bookingStatuses.contains(b.status)
                        ? b.status
                        : bookingStatuses.first,
                    decoration: const InputDecoration(
                      labelText: 'Update Stage',
                    ),
                    items: bookingStatuses
                        .map((s) => DropdownMenuItem(value: s, child: Text(s)))
                        .toList(),
                    onChanged: (v) {
                      if (v != null && v != b.status) _updateBooking(b, v);
                    },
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
