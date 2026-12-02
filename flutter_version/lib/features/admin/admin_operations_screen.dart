import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/utils/formatters.dart';
import '../../shared/models/marketplace_models.dart';
import '../../shared/services/marketplace_service.dart';
import '../../shared/widgets/common_widgets.dart';
import '../../theme/app_theme.dart';

/// Admin Operations Console: Users RBAC, Enquiries, Visits, Bookings Disputes,
/// and Support Queries resolution.
class AdminOperationsScreen extends StatefulWidget {
  const AdminOperationsScreen({super.key});

  @override
  State<AdminOperationsScreen> createState() => _AdminOperationsScreenState();
}

class _AdminOperationsScreenState extends State<AdminOperationsScreen>
    with SingleTickerProviderStateMixin {
  late final TabController _tabs;
  bool _loading = true;
  String? _error;
  List<Map<String, dynamic>> _users = const [];
  List<EnquiryItem> _enquiries = const [];
  List<AppointmentItem> _appointments = const [];
  List<BookingItem> _bookings = const [];
  List<Map<String, dynamic>> _queries = const [];

  @override
  void initState() {
    super.initState();
    _tabs = TabController(length: 5, vsync: this);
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
        s.fetchAdminUsers(),
        s.fetchAdminEnquiries(),
        s.fetchAdminAppointments(),
        s.fetchAdminBookings(),
        s.fetchAdminQueries(),
      ]);
      if (!mounted) return;
      setState(() {
        _users = results[0] as List<Map<String, dynamic>>;
        _enquiries = results[1] as List<EnquiryItem>;
        _appointments = results[2] as List<AppointmentItem>;
        _bookings = results[3] as List<BookingItem>;
        _queries = results[4] as List<Map<String, dynamic>>;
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

  Future<void> _toggleUserActive(Map<String, dynamic> user) async {
    final active = user['is_active'] != false;
    await context.read<MarketplaceService>().updateAdminUser(
      user['id'].toString(),
      {'isActive': !active},
    );
    await _load();
  }

  Future<void> _resolveQuery(Map<String, dynamic> q) async {
    final noteCtrl = TextEditingController(
      text: q['resolution_details']?.toString() ?? '',
    );
    String status = q['status']?.toString() ?? 'IN_PROGRESS';
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModal) => AlertDialog(
          title: Text('Resolve ${q['query_code'] ?? ''}'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              DropdownButtonFormField<String>(
                initialValue: status,
                items:
                    const [
                          'OPEN',
                          'IN_PROGRESS',
                          'AWAITING_RESPONSE',
                          'ESCALATED',
                          'RESOLVED',
                          'CLOSED',
                        ]
                        .map((s) => DropdownMenuItem(value: s, child: Text(s)))
                        .toList(),
                onChanged: (v) {
                  if (v != null) setModal(() => status = v);
                },
              ),
              const SizedBox(height: 10),
              TextField(
                controller: noteCtrl,
                maxLines: 3,
                decoration: const InputDecoration(
                  labelText: 'Resolution Details',
                ),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text('Cancel'),
            ),
            ElevatedButton(
              onPressed: () => Navigator.pop(ctx, true),
              child: const Text('Save'),
            ),
          ],
        ),
      ),
    );
    if (ok != true || !mounted) return;
    await context.read<MarketplaceService>().updateAdminQuery(
      q['id'].toString(),
      {'status': status, 'resolutionDetails': noteCtrl.text.trim()},
    );
    await _load();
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
            Tab(text: 'Users (${_users.length})'),
            Tab(text: 'Enquiries (${_enquiries.length})'),
            Tab(text: 'Visits (${_appointments.length})'),
            Tab(text: 'Bookings (${_bookings.length})'),
            Tab(text: 'Queries (${_queries.length})'),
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
                    _buildUsers(),
                    _buildEnquiries(),
                    _buildVisits(),
                    _buildBookings(),
                    _buildQueries(),
                  ],
                ),
        ),
      ],
    );
  }

  Widget _buildUsers() {
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView.separated(
        padding: const EdgeInsets.all(16),
        itemCount: _users.length,
        separatorBuilder: (_, _) => const SizedBox(height: 10),
        itemBuilder: (_, idx) {
          final u = _users[idx];
          final active = u['is_active'] != false;
          return Card(
            child: ListTile(
              title: Text(
                u['full_name']?.toString() ?? '',
                style: const TextStyle(fontWeight: FontWeight.w700),
              ),
              subtitle: Text(
                '${u['email'] ?? ''}\nRole: ${u['role'] ?? 'customer'}',
              ),
              isThreeLine: true,
              trailing: TextButton(
                onPressed: () => _toggleUserActive(u),
                child: Text(
                  active ? 'Suspend' : 'Activate',
                  style: TextStyle(
                    color: active ? Colors.redAccent : AppColors.teal,
                  ),
                ),
              ),
            ),
          );
        },
      ),
    );
  }

  Widget _buildEnquiries() {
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
              title: Text(e.subject),
              subtitle: Text('${e.propertyTitle} • ${e.buyerName ?? ''}'),
              trailing: StatusBadge(status: e.status),
            ),
          );
        },
      ),
    );
  }

  Widget _buildVisits() {
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView.separated(
        padding: const EdgeInsets.all(16),
        itemCount: _appointments.length,
        separatorBuilder: (_, _) => const SizedBox(height: 10),
        itemBuilder: (_, idx) {
          final a = _appointments[idx];
          return Card(
            child: ListTile(
              title: Text(a.propertyTitle),
              subtitle: Text(
                '${a.buyerName ?? ''} • ${Formatters.shortDate(a.scheduledDate)} (${a.timeSlot})',
              ),
              trailing: StatusBadge(status: a.status),
            ),
          );
        },
      ),
    );
  }

  Widget _buildBookings() {
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView.separated(
        padding: const EdgeInsets.all(16),
        itemCount: _bookings.length,
        separatorBuilder: (_, _) => const SizedBox(height: 10),
        itemBuilder: (_, idx) {
          final b = _bookings[idx];
          return Card(
            child: ListTile(
              title: Text(b.propertyTitle),
              subtitle: Text(
                '${b.bookingCode} • ${Formatters.currency(b.bookingAmount)}',
              ),
              trailing: OutlinedButton(
                onPressed: () async {
                  await context
                      .read<MarketplaceService>()
                      .toggleAdminBookingDispute(b.id, !b.disputeFlag);
                  _load();
                },
                child: Text(b.disputeFlag ? 'Clear Dispute' : 'Flag Dispute'),
              ),
            ),
          );
        },
      ),
    );
  }

  Widget _buildQueries() {
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView.separated(
        padding: const EdgeInsets.all(16),
        itemCount: _queries.length,
        separatorBuilder: (_, _) => const SizedBox(height: 10),
        itemBuilder: (_, idx) {
          final q = _queries[idx];
          return Card(
            child: ListTile(
              onTap: () => _resolveQuery(q),
              title: Text(
                q['subject']?.toString() ?? '',
                style: const TextStyle(fontWeight: FontWeight.w700),
              ),
              subtitle: Text(
                '${q['query_code'] ?? ''} • ${q['category'] ?? ''}',
              ),
              trailing: StatusBadge(status: q['status']?.toString() ?? 'OPEN'),
            ),
          );
        },
      ),
    );
  }
}
