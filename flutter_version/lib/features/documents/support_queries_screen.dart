import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/utils/formatters.dart';
import '../../shared/services/marketplace_service.dart';
import '../../shared/widgets/common_widgets.dart';
import '../../theme/app_theme.dart';

/// Shared support ticket submission & tracking screen backed by `/api/queries`.
class SupportQueriesScreen extends StatefulWidget {
  const SupportQueriesScreen({super.key});

  @override
  State<SupportQueriesScreen> createState() => _SupportQueriesScreenState();
}

class _SupportQueriesScreenState extends State<SupportQueriesScreen> {
  bool _loading = true;
  String? _error;
  List<Map<String, dynamic>> _queries = const [];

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
      final rows = await context
          .read<MarketplaceService>()
          .fetchSupportQueries();
      if (!mounted) return;
      setState(() {
        _queries = rows;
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

  void _openCreateTicket() {
    final formKey = GlobalKey<FormState>();
    final subject = TextEditingController();
    final description = TextEditingController();
    String category = 'User Support';
    String priority = 'MEDIUM';
    bool saving = false;

    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => Padding(
          padding: EdgeInsets.fromLTRB(
            20,
            8,
            20,
            MediaQuery.of(ctx).viewInsets.bottom + 24,
          ),
          child: SingleChildScrollView(
            child: Form(
              key: formKey,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(
                    'Raise Support Ticket',
                    style: Theme.of(ctx).textTheme.titleLarge?.copyWith(
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  const SizedBox(height: 12),
                  DropdownButtonFormField<String>(
                    initialValue: category,
                    decoration: const InputDecoration(labelText: 'Category'),
                    items:
                        const [
                              'User Support',
                              'Property Complaint',
                              'Vendor Complaint',
                              'Appointment Issue',
                              'Booking Issue',
                              'Payment Issue',
                              'Technical Issue',
                              'Account Verification Issue',
                            ]
                            .map(
                              (c) => DropdownMenuItem(value: c, child: Text(c)),
                            )
                            .toList(),
                    onChanged: (v) {
                      if (v != null) setModalState(() => category = v);
                    },
                  ),
                  const SizedBox(height: 10),
                  DropdownButtonFormField<String>(
                    initialValue: priority,
                    decoration: const InputDecoration(labelText: 'Priority'),
                    items: const ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']
                        .map((e) => DropdownMenuItem(value: e, child: Text(e)))
                        .toList(),
                    onChanged: (v) {
                      if (v != null) setModalState(() => priority = v);
                    },
                  ),
                  const SizedBox(height: 10),
                  TextFormField(
                    controller: subject,
                    decoration: const InputDecoration(labelText: 'Subject *'),
                    validator: (v) =>
                        InputValidators.requiredText(v, 'Subject', min: 4),
                  ),
                  const SizedBox(height: 10),
                  TextFormField(
                    controller: description,
                    maxLines: 4,
                    decoration: const InputDecoration(
                      labelText: 'Description *',
                    ),
                    validator: (v) =>
                        InputValidators.requiredText(v, 'Description', min: 10),
                  ),
                  const SizedBox(height: 14),
                  ElevatedButton(
                    onPressed: saving
                        ? null
                        : () async {
                            if (!formKey.currentState!.validate()) return;
                            setModalState(() => saving = true);
                            try {
                              await context
                                  .read<MarketplaceService>()
                                  .submitSupportQuery(
                                    category: category,
                                    subject: subject.text,
                                    description: description.text,
                                    priority: priority,
                                  );
                              if (!ctx.mounted) return;
                              Navigator.pop(ctx);
                              _load();
                            } catch (e) {
                              if (!ctx.mounted) return;
                              ScaffoldMessenger.of(ctx).showSnackBar(
                                SnackBar(content: Text(e.toString())),
                              );
                            } finally {
                              if (ctx.mounted) {
                                setModalState(() => saving = false);
                              }
                            }
                          },
                    child: Text(saving ? 'Submitting...' : 'Submit Ticket'),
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
    return Scaffold(
      appBar: AppBar(title: const Text('Help & Support Tickets')),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _openCreateTicket,
        icon: const Icon(Icons.add_comment_outlined),
        label: const Text('New Ticket'),
      ),
      body: RefreshIndicator(
        onRefresh: _load,
        child: _loading
            ? const Padding(
                padding: EdgeInsets.all(16),
                child: SkeletonListPlaceholder(count: 3),
              )
            : _error != null
            ? ListView(
                padding: const EdgeInsets.all(16),
                children: [ErrorRetryCard(message: _error!, onRetry: _load)],
              )
            : _queries.isEmpty
            ? ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  EmptyStateCard(
                    icon: Icons.support_agent_rounded,
                    title: 'No Support Queries',
                    message:
                        'Need assistance with KYC, listings, or bookings? Open a ticket.',
                    action: ElevatedButton(
                      onPressed: _openCreateTicket,
                      child: const Text('Create Ticket'),
                    ),
                  ),
                ],
              )
            : ListView.separated(
                padding: const EdgeInsets.fromLTRB(16, 16, 16, 88),
                itemCount: _queries.length,
                separatorBuilder: (_, _) => const SizedBox(height: 12),
                itemBuilder: (_, idx) {
                  final q = _queries[idx];
                  return Card(
                    child: Padding(
                      padding: const EdgeInsets.all(14),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              StatusBadge(
                                status: q['status']?.toString() ?? 'OPEN',
                              ),
                              const SizedBox(width: 8),
                              Expanded(
                                child: Text(
                                  q['query_code']?.toString() ?? '',
                                  style: const TextStyle(
                                    fontSize: 12,
                                    color: AppColors.textMuted,
                                  ),
                                ),
                              ),
                              Text(
                                q['priority']?.toString() ?? 'MEDIUM',
                                style: const TextStyle(
                                  fontSize: 11,
                                  fontWeight: FontWeight.w700,
                                  color: AppColors.gold,
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 8),
                          Text(
                            q['subject']?.toString() ?? '',
                            style: const TextStyle(
                              fontWeight: FontWeight.w700,
                              fontSize: 15,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(q['description']?.toString() ?? ''),
                          if ((q['resolution_notes']?.toString() ?? '')
                              .isNotEmpty) ...[
                            const Divider(height: 18),
                            Text(
                              'Admin Response: ${q['resolution_notes']}',
                              style: const TextStyle(
                                color: AppColors.teal,
                                fontSize: 12,
                              ),
                            ),
                          ],
                          const SizedBox(height: 6),
                          Text(
                            Formatters.dateTime(q['created_at']?.toString()),
                            style: const TextStyle(
                              fontSize: 11,
                              color: AppColors.textMuted,
                            ),
                          ),
                        ],
                      ),
                    ),
                  );
                },
              ),
      ),
    );
  }
}
