import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/utils/formatters.dart';
import '../../shared/models/property_model.dart';
import '../../shared/services/marketplace_service.dart';
import '../../shared/widgets/common_widgets.dart';
import '../../theme/app_theme.dart';
import 'property_form_screen.dart';

/// Approved Vendor Property Listing CRUD screen.
class VendorPropertiesScreen extends StatefulWidget {
  const VendorPropertiesScreen({super.key});

  @override
  State<VendorPropertiesScreen> createState() => _VendorPropertiesScreenState();
}

class _VendorPropertiesScreenState extends State<VendorPropertiesScreen> {
  String _statusFilter = 'ALL';
  bool _loading = true;
  String? _error;
  List<PropertyItem> _items = const [];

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
      final list = await context
          .read<MarketplaceService>()
          .fetchVendorProperties(status: _statusFilter);
      if (!mounted) return;
      setState(() {
        _items = list;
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

  Future<void> _openForm([PropertyItem? editing]) async {
    final saved = await Navigator.of(context).push<bool>(
      MaterialPageRoute<bool>(
        builder: (_) => PropertyFormScreen(editing: editing),
      ),
    );
    if (saved == true) _load();
  }

  Future<void> _deleteDraft(PropertyItem p) async {
    try {
      await context.read<MarketplaceService>().deleteVendorProperty(p.id);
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
    const statuses = [
      'ALL',
      'DRAFT',
      'PENDING_APPROVAL',
      'PUBLISHED',
      'REJECTED',
      'SOLD',
    ];

    return Scaffold(
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => _openForm(),
        icon: const Icon(Icons.add_home_work_outlined),
        label: const Text('Add Property'),
      ),
      body: Column(
        children: [
          SizedBox(
            height: 48,
            child: ListView.separated(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
              scrollDirection: Axis.horizontal,
              itemCount: statuses.length,
              separatorBuilder: (_, _) => const SizedBox(width: 8),
              itemBuilder: (_, idx) {
                final s = statuses[idx];
                return ChoiceChip(
                  label: Text(s.replaceAll('_', ' ')),
                  selected: _statusFilter == s,
                  onSelected: (_) {
                    setState(() => _statusFilter = s);
                    _load();
                  },
                );
              },
            ),
          ),
          Expanded(
            child: RefreshIndicator(
              onRefresh: _load,
              child: _loading
                  ? const Padding(
                      padding: EdgeInsets.all(16),
                      child: SkeletonListPlaceholder(count: 3),
                    )
                  : _error != null
                  ? ListView(
                      padding: const EdgeInsets.all(16),
                      children: [
                        ErrorRetryCard(message: _error!, onRetry: _load),
                      ],
                    )
                  : _items.isEmpty
                  ? ListView(
                      padding: const EdgeInsets.all(16),
                      children: [
                        EmptyStateCard(
                          icon: Icons.apartment_rounded,
                          title: 'No Properties Found',
                          message:
                              'Create a listing draft or submit a property for Admin review.',
                          action: ElevatedButton(
                            onPressed: () => _openForm(),
                            child: const Text('Create Property'),
                          ),
                        ),
                      ],
                    )
                  : ListView.separated(
                      padding: const EdgeInsets.fromLTRB(16, 10, 16, 88),
                      itemCount: _items.length,
                      separatorBuilder: (_, _) => const SizedBox(height: 12),
                      itemBuilder: (_, idx) {
                        final p = _items[idx];
                        final canDelete =
                            p.status == 'DRAFT' || p.status == 'REJECTED';
                        return Card(
                          child: Padding(
                            padding: const EdgeInsets.all(14),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  children: [
                                    StatusBadge(status: p.status),
                                    const Spacer(),
                                    Text(
                                      p.propertyCode,
                                      style: const TextStyle(
                                        fontSize: 11,
                                        color: AppColors.textMuted,
                                      ),
                                    ),
                                  ],
                                ),
                                const SizedBox(height: 8),
                                Text(
                                  p.title,
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w800,
                                    fontSize: 16,
                                  ),
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  '${p.locality}, ${p.city} • ${Formatters.currency(p.totalPrice)}',
                                  style: const TextStyle(
                                    color: AppColors.gold,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                                if ((p.rejectionReason ?? '').isNotEmpty) ...[
                                  const SizedBox(height: 6),
                                  Text(
                                    'Admin Note: ${p.rejectionReason}',
                                    style: const TextStyle(
                                      fontSize: 12,
                                      color: Colors.redAccent,
                                    ),
                                  ),
                                ],
                                const SizedBox(height: 10),
                                Row(
                                  children: [
                                    OutlinedButton.icon(
                                      onPressed: () => _openForm(p),
                                      icon: const Icon(
                                        Icons.edit_outlined,
                                        size: 16,
                                      ),
                                      label: const Text('Edit'),
                                    ),
                                    if (canDelete) ...[
                                      const SizedBox(width: 8),
                                      TextButton(
                                        onPressed: () => _deleteDraft(p),
                                        child: const Text(
                                          'Delete',
                                          style: TextStyle(
                                            color: Colors.redAccent,
                                          ),
                                        ),
                                      ),
                                    ],
                                  ],
                                ),
                              ],
                            ),
                          ),
                        );
                      },
                    ),
            ),
          ),
        ],
      ),
    );
  }
}
