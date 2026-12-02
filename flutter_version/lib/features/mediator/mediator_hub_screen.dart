import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/config/app_config.dart';
import '../../core/utils/formatters.dart';
import '../../shared/models/mediator_models.dart';
import '../../shared/services/auth_provider.dart';
import '../../shared/services/marketplace_service.dart';
import '../../shared/widgets/common_widgets.dart';
import '../../theme/app_theme.dart';
import 'collaboration_workspace_screen.dart';
import 'mediator_detail_screen.dart';

/// Approved Vendor & Mediator Collaboration Hub:
/// 1. Discover verified mediators by state/city/area/specialization
/// 2. Manage incoming, sent, and accepted Connections
/// 3. Manage Property Collaborations & Deal Rooms
/// 4. Configure Working Locations & Contact Privacy Controls
class MediatorHubScreen extends StatefulWidget {
  const MediatorHubScreen({super.key});

  @override
  State<MediatorHubScreen> createState() => _MediatorHubScreenState();
}

class _MediatorHubScreenState extends State<MediatorHubScreen>
    with SingleTickerProviderStateMixin {
  late final TabController _tabs;

  @override
  void initState() {
    super.initState();
    _tabs = TabController(length: 4, vsync: this);
  }

  @override
  void dispose() {
    _tabs.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        TabBar(
          controller: _tabs,
          isScrollable: true,
          tabAlignment: TabAlignment.start,
          tabs: const [
            Tab(text: 'Discover'),
            Tab(text: 'Connections'),
            Tab(text: 'Collaborations'),
            Tab(text: 'Locations & Privacy'),
          ],
        ),
        Expanded(
          child: TabBarView(
            controller: _tabs,
            children: const [
              _DiscoverMediatorsTab(),
              _ConnectionsTab(),
              _CollaborationsTab(),
              _LocationsPrivacyTab(),
            ],
          ),
        ),
      ],
    );
  }
}

class _DiscoverMediatorsTab extends StatefulWidget {
  const _DiscoverMediatorsTab();

  @override
  State<_DiscoverMediatorsTab> createState() => _DiscoverMediatorsTabState();
}

class _DiscoverMediatorsTabState extends State<_DiscoverMediatorsTab> {
  final _qCtrl = TextEditingController();
  final _cityCtrl = TextEditingController();
  String _spec = 'ALL';
  bool _verifiedOnly = false;
  bool _loading = true;
  String? _error;
  List<MediatorSummary> _list = const [];

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  @override
  void dispose() {
    _qCtrl.dispose();
    _cityCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final res = await context.read<MarketplaceService>().discoverMediators(
        q: _qCtrl.text,
        city: _cityCtrl.text.trim(),
        specialization: _spec,
        verifiedOnly: _verifiedOnly,
      );
      if (!mounted) return;
      setState(() {
        _list = res;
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

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
          child: Column(
            children: [
              Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: _qCtrl,
                      onSubmitted: (_) => _load(),
                      decoration: const InputDecoration(
                        hintText: 'Search mediator name, company, code...',
                        prefixIcon: Icon(Icons.search_rounded),
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: TextField(
                      controller: _cityCtrl,
                      onSubmitted: (_) => _load(),
                      decoration: const InputDecoration(
                        hintText: 'Filter City',
                        prefixIcon: Icon(Icons.location_city_rounded),
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              Row(
                children: [
                  Expanded(
                    child: DropdownButtonFormField<String>(
                      initialValue: _spec,
                      decoration: const InputDecoration(
                        labelText: 'Specialization',
                        isDense: true,
                      ),
                      items: ['ALL', ...AppConfig.creatableCategories]
                          .map(
                            (c) => DropdownMenuItem(
                              value: c,
                              child: Text(c, overflow: TextOverflow.ellipsis),
                            ),
                          )
                          .toList(),
                      onChanged: (v) {
                        if (v != null) {
                          setState(() => _spec = v);
                          _load();
                        }
                      },
                    ),
                  ),
                  const SizedBox(width: 8),
                  FilterChip(
                    label: const Text('Verified'),
                    selected: _verifiedOnly,
                    onSelected: (v) {
                      setState(() => _verifiedOnly = v);
                      _load();
                    },
                  ),
                ],
              ),
            ],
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
                : _list.isEmpty
                ? ListView(
                    padding: const EdgeInsets.all(16),
                    children: const [
                      EmptyStateCard(
                        icon: Icons.people_outline_rounded,
                        title: 'No Matching Mediators',
                        message:
                            'Adjust city or specialization filters to discover verified B2B partners.',
                      ),
                    ],
                  )
                : ListView.separated(
                    padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
                    itemCount: _list.length,
                    separatorBuilder: (_, _) => const SizedBox(height: 10),
                    itemBuilder: (_, idx) {
                      final m = _list[idx];
                      return Card(
                        child: ListTile(
                          onTap: () => Navigator.of(context)
                              .push(
                                MaterialPageRoute<void>(
                                  builder: (_) =>
                                      MediatorDetailScreen(userId: m.userId),
                                ),
                              )
                              .then((_) => _load()),
                          title: Text(
                            '${m.displayName} • ${m.companyName}',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(fontWeight: FontWeight.w800),
                          ),
                          subtitle: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                '${m.mediatorCode} • ${m.activeListingCount} listings • ${m.experienceYears} yrs exp',
                                style: const TextStyle(fontSize: 12),
                              ),
                              if (m.workingLocations.isNotEmpty)
                                Text(
                                  m.workingLocations
                                      .take(2)
                                      .map((l) => l.displayLabel)
                                      .join(' | '),
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    fontSize: 11,
                                    color: AppColors.gold,
                                  ),
                                ),
                            ],
                          ),
                          trailing: StatusBadge(status: m.connectionStatus),
                        ),
                      );
                    },
                  ),
          ),
        ),
      ],
    );
  }
}

class _ConnectionsTab extends StatefulWidget {
  const _ConnectionsTab();

  @override
  State<_ConnectionsTab> createState() => _ConnectionsTabState();
}

class _ConnectionsTabState extends State<_ConnectionsTab> {
  String _box = 'incoming';
  bool _loading = true;
  String? _error;
  List<Map<String, dynamic>> _requests = const [];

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
      final res = await context
          .read<MarketplaceService>()
          .fetchConnectionRequests(box: _box);
      if (!mounted) return;
      final rows = (res['requests'] as List? ?? const [])
          .whereType<Map>()
          .map((m) => m.map((k, v) => MapEntry(k.toString(), v)))
          .toList();
      setState(() {
        _requests = rows;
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

  Future<void> _act(String connId, String action) async {
    final service = context.read<MarketplaceService>();
    final auth = context.read<AuthProvider>();
    try {
      await service.actOnConnection(connId, action);
      await auth.refreshMe(silent: true);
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
    const boxes = ['incoming', 'sent', 'accepted', 'rejected', 'cancelled'];
    return Column(
      children: [
        SizedBox(
          height: 46,
          child: ListView.separated(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
            scrollDirection: Axis.horizontal,
            itemCount: boxes.length,
            separatorBuilder: (_, _) => const SizedBox(width: 8),
            itemBuilder: (_, idx) {
              final b = boxes[idx];
              return ChoiceChip(
                label: Text(b.toUpperCase()),
                selected: _box == b,
                onSelected: (_) {
                  setState(() => _box = b);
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
                : _requests.isEmpty
                ? ListView(
                    padding: const EdgeInsets.all(16),
                    children: [
                      EmptyStateCard(
                        icon: Icons.group_outlined,
                        title: 'No ${_box.toUpperCase()} Requests',
                        message:
                            'Partner connection requests in this folder appear here.',
                      ),
                    ],
                  )
                : ListView.separated(
                    padding: const EdgeInsets.all(16),
                    itemCount: _requests.length,
                    separatorBuilder: (_, _) => const SizedBox(height: 10),
                    itemBuilder: (_, idx) {
                      final r = _requests[idx];
                      final connId = r['id']?.toString() ?? '';
                      final otherId = r['other_user_id']?.toString() ?? '';
                      return Card(
                        child: Padding(
                          padding: const EdgeInsets.all(14),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                children: [
                                  StatusBadge(
                                    status:
                                        r['status']?.toString() ?? 'PENDING',
                                  ),
                                  const Spacer(),
                                  Text(
                                    r['mediator_code']?.toString() ?? '',
                                    style: const TextStyle(
                                      fontSize: 11,
                                      color: AppColors.textMuted,
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 8),
                              Text(
                                '${r['display_name'] ?? ''} (${r['company_name'] ?? ''})',
                                style: const TextStyle(
                                  fontWeight: FontWeight.w800,
                                ),
                              ),
                              if ((r['message']?.toString() ?? '')
                                  .isNotEmpty) ...[
                                const SizedBox(height: 4),
                                Text(
                                  r['message']!.toString(),
                                  style: const TextStyle(fontSize: 12),
                                ),
                              ],
                              const SizedBox(height: 10),
                              Wrap(
                                spacing: 8,
                                children: [
                                  OutlinedButton(
                                    onPressed: () => Navigator.of(context)
                                        .push(
                                          MaterialPageRoute<void>(
                                            builder: (_) =>
                                                MediatorDetailScreen(
                                                  userId: otherId,
                                                ),
                                          ),
                                        )
                                        .then((_) => _load()),
                                    child: const Text('Profile'),
                                  ),
                                  if (_box == 'incoming') ...[
                                    ElevatedButton(
                                      onPressed: () => _act(connId, 'ACCEPT'),
                                      child: const Text('Accept'),
                                    ),
                                    TextButton(
                                      onPressed: () => _act(connId, 'REJECT'),
                                      child: const Text(
                                        'Reject',
                                        style: TextStyle(
                                          color: Colors.redAccent,
                                        ),
                                      ),
                                    ),
                                  ],
                                  if (_box == 'sent')
                                    TextButton(
                                      onPressed: () => _act(connId, 'CANCEL'),
                                      child: const Text('Cancel'),
                                    ),
                                  if (_box == 'accepted')
                                    TextButton(
                                      onPressed: () => _act(connId, 'REMOVE'),
                                      child: const Text(
                                        'Disconnect',
                                        style: TextStyle(
                                          color: Colors.redAccent,
                                        ),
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
          ),
        ),
      ],
    );
  }
}

class _CollaborationsTab extends StatefulWidget {
  const _CollaborationsTab();

  @override
  State<_CollaborationsTab> createState() => _CollaborationsTabState();
}

class _CollaborationsTabState extends State<_CollaborationsTab> {
  String _box = 'all';
  bool _loading = true;
  String? _error;
  List<CollaborationItem> _items = const [];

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
      final res = await context.read<MarketplaceService>().fetchCollaborations(
        box: _box,
      );
      if (!mounted) return;
      setState(() {
        _items = res;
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

  @override
  Widget build(BuildContext context) {
    const boxes = ['all', 'received', 'sent', 'active', 'completed'];
    return Column(
      children: [
        SizedBox(
          height: 46,
          child: ListView.separated(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
            scrollDirection: Axis.horizontal,
            itemCount: boxes.length,
            separatorBuilder: (_, _) => const SizedBox(width: 8),
            itemBuilder: (_, idx) {
              final b = boxes[idx];
              return ChoiceChip(
                label: Text(b.toUpperCase()),
                selected: _box == b,
                onSelected: (_) {
                  setState(() => _box = b);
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
                    children: const [
                      EmptyStateCard(
                        icon: Icons.handshake_outlined,
                        title: 'No Property Collaborations',
                        message:
                            'Discover mediators and open any listing to initiate a shared mandate.',
                      ),
                    ],
                  )
                : ListView.separated(
                    padding: const EdgeInsets.all(16),
                    itemCount: _items.length,
                    separatorBuilder: (_, _) => const SizedBox(height: 10),
                    itemBuilder: (_, idx) {
                      final c = _items[idx];
                      return Card(
                        child: ListTile(
                          onTap: () => Navigator.of(context)
                              .push(
                                MaterialPageRoute<void>(
                                  builder: (_) => CollaborationWorkspaceScreen(
                                    collaborationId: c.id,
                                  ),
                                ),
                              )
                              .then((_) => _load()),
                          title: Text(
                            c.propertyTitle,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(fontWeight: FontWeight.w800),
                          ),
                          subtitle: Text(
                            '${c.collaborationCode} • ${c.partnerDisplay}\n${Formatters.currency(c.propertyPrice)} • ${c.roleInCollaboration}',
                          ),
                          isThreeLine: true,
                          trailing: StatusBadge(status: c.status),
                        ),
                      );
                    },
                  ),
          ),
        ),
      ],
    );
  }
}

class _LocationsPrivacyTab extends StatefulWidget {
  const _LocationsPrivacyTab();

  @override
  State<_LocationsPrivacyTab> createState() => _LocationsPrivacyTabState();
}

class _LocationsPrivacyTabState extends State<_LocationsPrivacyTab> {
  bool _loading = true;
  bool _saving = false;
  String? _error;
  List<Map<String, dynamic>> _catalog = const [];
  final Set<String> _selectedIds = {};

  final _bioCtrl = TextEditingController();
  final _expCtrl = TextEditingController();
  String _profileVisibility = 'MEDIATORS_ONLY';
  String _connectionVisibility = 'CONNECTIONS_ONLY';
  String _contactPrivacy = 'COLLABORATION_ONLY';

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  @override
  void dispose() {
    _bioCtrl.dispose();
    _expCtrl.dispose();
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
        s.fetchMediatorLocations(),
        s.fetchMediatorProfileSettings(),
      ]);
      if (!mounted) return;
      final locRes = results[0];
      final profRes = results[1];

      final catalog = (locRes['locations'] as List? ?? const [])
          .whereType<Map>()
          .map((m) => m.map((k, v) => MapEntry(k.toString(), v)))
          .toList();
      final working = (locRes['workingLocations'] as List? ?? const [])
          .whereType<Map>();
      final prof = (profRes['mediatorProfile'] as Map?) ?? const {};

      setState(() {
        _catalog = catalog;
        _selectedIds
          ..clear()
          ..addAll(
            working
                .map((w) => w['id']?.toString() ?? '')
                .where((id) => id.isNotEmpty),
          );
        _bioCtrl.text = prof['bio']?.toString() ?? '';
        _expCtrl.text = prof['experience_years']?.toString() ?? '0';
        _profileVisibility =
            prof['profile_visibility']?.toString() ?? 'MEDIATORS_ONLY';
        _connectionVisibility =
            prof['connection_visibility']?.toString() ?? 'CONNECTIONS_ONLY';
        _contactPrivacy =
            prof['contact_privacy']?.toString() ?? 'COLLABORATION_ONLY';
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

  Future<void> _saveAll() async {
    setState(() => _saving = true);
    final s = context.read<MarketplaceService>();
    try {
      await Future.wait([
        s.updateWorkingLocations(_selectedIds.toList()),
        s.updateMediatorProfileSettings({
          'bio': _bioCtrl.text.trim(),
          'experienceYears': int.tryParse(_expCtrl.text.trim()) ?? 0,
          'profileVisibility': _profileVisibility,
          'connectionVisibility': _connectionVisibility,
          'contactPrivacy': _contactPrivacy,
        }),
      ]);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Working locations & privacy settings saved.'),
        ),
      );
      await _load();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text(e.toString())));
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const Padding(
        padding: EdgeInsets.all(16),
        child: SkeletonListPlaceholder(count: 3),
      );
    }
    if (_error != null) {
      return Padding(
        padding: const EdgeInsets.all(16),
        child: ErrorRetryCard(message: _error!, onRetry: _load),
      );
    }

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 32),
        children: [
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Text(
                    'Mediator Bio & Contact Privacy',
                    style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: _bioCtrl,
                    maxLines: 3,
                    decoration: const InputDecoration(
                      labelText: 'Practice Overview / Bio',
                    ),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: _expCtrl,
                    keyboardType: TextInputType.number,
                    decoration: const InputDecoration(
                      labelText: 'Years of Experience',
                    ),
                  ),
                  const SizedBox(height: 10),
                  DropdownButtonFormField<String>(
                    initialValue: _profileVisibility,
                    decoration: const InputDecoration(
                      labelText: 'Profile Visibility',
                    ),
                    items: const [
                      DropdownMenuItem(
                        value: 'PUBLIC_MEDIATORS',
                        child: Text('Public to Verified Mediators'),
                      ),
                      DropdownMenuItem(
                        value: 'MEDIATORS_ONLY',
                        child: Text('Approved Mediators Only'),
                      ),
                      DropdownMenuItem(
                        value: 'HIDDEN',
                        child: Text('Hidden from Discovery'),
                      ),
                    ],
                    onChanged: (v) {
                      if (v != null) setState(() => _profileVisibility = v);
                    },
                  ),
                  const SizedBox(height: 10),
                  DropdownButtonFormField<String>(
                    initialValue: _contactPrivacy,
                    decoration: const InputDecoration(
                      labelText: 'Email / Phone Privacy Rule',
                    ),
                    items: const [
                      DropdownMenuItem(
                        value: 'HIDDEN',
                        child: Text('Always Hidden (Platform Only)'),
                      ),
                      DropdownMenuItem(
                        value: 'CONNECTIONS_ONLY',
                        child: Text('Share With Connected Mediators'),
                      ),
                      DropdownMenuItem(
                        value: 'COLLABORATION_ONLY',
                        child: Text('Share Only Inside Active Collaborations'),
                      ),
                    ],
                    onChanged: (v) {
                      if (v != null) setState(() => _contactPrivacy = v);
                    },
                  ),
                  const SizedBox(height: 10),
                  DropdownButtonFormField<String>(
                    initialValue: _connectionVisibility,
                    decoration: const InputDecoration(
                      labelText: 'Connections List Visibility',
                    ),
                    items: const [
                      DropdownMenuItem(value: 'PUBLIC', child: Text('Public')),
                      DropdownMenuItem(
                        value: 'CONNECTIONS_ONLY',
                        child: Text('Connections Only'),
                      ),
                      DropdownMenuItem(
                        value: 'PRIVATE',
                        child: Text('Private'),
                      ),
                    ],
                    onChanged: (v) {
                      if (v != null) {
                        setState(() => _connectionVisibility = v);
                      }
                    },
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 16),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Active Working Locations (${_selectedIds.length} selected)',
                    style: const TextStyle(
                      fontWeight: FontWeight.w800,
                      fontSize: 16,
                    ),
                  ),
                  const SizedBox(height: 8),
                  ..._catalog.take(40).map((loc) {
                    final id = loc['id']?.toString() ?? '';
                    final checked = _selectedIds.contains(id);
                    return CheckboxListTile(
                      dense: true,
                      contentPadding: EdgeInsets.zero,
                      value: checked,
                      title: Text('${loc['area'] ?? ''}, ${loc['city'] ?? ''}'),
                      subtitle: Text(
                        '${loc['district'] ?? ''}, ${loc['state'] ?? ''}',
                        style: const TextStyle(fontSize: 11),
                      ),
                      onChanged: (v) {
                        setState(() {
                          if (v == true) {
                            _selectedIds.add(id);
                          } else {
                            _selectedIds.remove(id);
                          }
                        });
                      },
                    );
                  }),
                ],
              ),
            ),
          ),
          const SizedBox(height: 16),
          ElevatedButton(
            onPressed: _saving ? null : _saveAll,
            child: Text(_saving ? 'Saving...' : 'Save Locations & Privacy'),
          ),
        ],
      ),
    );
  }
}
