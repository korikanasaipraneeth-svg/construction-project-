import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/utils/formatters.dart';
import '../../shared/services/marketplace_service.dart';
import '../../shared/widgets/common_widgets.dart';
import '../../theme/app_theme.dart';

/// Shared Property Collaboration Workspace backed by
/// `/api/vendor/collaborations/[id]` and `/activities`.
/// Enforces server-side contact privacy: participant email/phone/address are
/// rendered ONLY when returned non-null by the server.
class CollaborationWorkspaceScreen extends StatefulWidget {
  final String collaborationId;

  const CollaborationWorkspaceScreen({
    super.key,
    required this.collaborationId,
  });

  @override
  State<CollaborationWorkspaceScreen> createState() =>
      _CollaborationWorkspaceScreenState();
}

class _CollaborationWorkspaceScreenState
    extends State<CollaborationWorkspaceScreen> {
  bool _loading = true;
  bool _posting = false;
  bool _acting = false;
  bool _shareOwnerContact = false;
  String? _error;
  Map<String, dynamic> _data = const {};
  final _msgCtrl = TextEditingController();
  String? _selectedDocId;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  @override
  void dispose() {
    _msgCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final res = await context
          .read<MarketplaceService>()
          .fetchCollaborationDetail(widget.collaborationId);
      if (!mounted) return;
      final col = (res['collaboration'] as Map?) ?? const {};
      setState(() {
        _data = res;
        _shareOwnerContact = col['shareOwnerContact'] == true;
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

  Future<void> _performAction(String action) async {
    setState(() => _acting = true);
    try {
      await context.read<MarketplaceService>().actOnCollaboration(
        widget.collaborationId,
        action: action,
        shareOwnerContact: _shareOwnerContact,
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

  Future<void> _postUpdate() async {
    final text = _msgCtrl.text.trim();
    if (text.isEmpty && _selectedDocId == null) return;
    setState(() => _posting = true);
    try {
      await context.read<MarketplaceService>().postCollaborationActivity(
        widget.collaborationId,
        content: text.isEmpty ? 'Shared property document' : text,
        documentId: _selectedDocId,
      );
      _msgCtrl.clear();
      setState(() => _selectedDocId = null);
      await _load();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text(e.toString())));
    } finally {
      if (mounted) setState(() => _posting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final col = (_data['collaboration'] as Map?) ?? const {};
    final prop = (col['property'] as Map?) ?? const {};
    final participants = (col['participants'] as Map?) ?? const {};
    final owner = (participants['owner'] as Map?) ?? const {};
    final requester = (participants['requester'] as Map?) ?? const {};
    final activities = (_data['activities'] as List?) ?? const [];
    final myDocs = (_data['myDocuments'] as List?) ?? const [];

    final status = col['status']?.toString() ?? 'PENDING';
    final role = col['roleInCollaboration']?.toString() ?? 'REQUESTER';
    final isOwner = role == 'OWNER';
    final isActive = status == 'ACCEPTED';

    return Scaffold(
      appBar: AppBar(
        title: Text(col['collaborationCode']?.toString() ?? 'Collaboration'),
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
                  padding: const EdgeInsets.fromLTRB(16, 12, 16, 28),
                  children: [
                    Card(
                      child: Padding(
                        padding: const EdgeInsets.all(16),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                StatusBadge(status: status),
                                const SizedBox(width: 8),
                                Chip(
                                  label: Text('Role: $role'),
                                  visualDensity: VisualDensity.compact,
                                ),
                              ],
                            ),
                            const SizedBox(height: 8),
                            Text(
                              prop['title']?.toString() ?? '',
                              style: const TextStyle(
                                fontSize: 17,
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                            Text(
                              '${prop['locality'] ?? ''}, ${prop['city'] ?? ''} • ${Formatters.currency(num.tryParse(prop['totalPrice']?.toString() ?? '') ?? 0)}',
                              style: const TextStyle(
                                color: AppColors.gold,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            const Divider(height: 20),
                            Text(
                              'Purpose: ${col['purpose'] ?? 'Buyer Match'}',
                              style: const TextStyle(
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            const SizedBox(height: 4),
                            Text(col['buyerRequirement']?.toString() ?? ''),
                            if ((col['buyerBudgetRange']?.toString() ?? '')
                                .isNotEmpty) ...[
                              const SizedBox(height: 4),
                              Text(
                                'Budget: ${col['buyerBudgetRange']}',
                                style: const TextStyle(
                                  fontSize: 12,
                                  color: AppColors.textMuted,
                                ),
                              ),
                            ],
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 12),
                    _ParticipantPrivacyCard(
                      title: 'Listing Owner',
                      participant: owner,
                    ),
                    const SizedBox(height: 10),
                    _ParticipantPrivacyCard(
                      title: 'Requesting Mediator',
                      participant: requester,
                    ),
                    if (status == 'PENDING' || isActive) ...[
                      const SizedBox(height: 12),
                      Card(
                        child: Padding(
                          padding: const EdgeInsets.all(14),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              if (isOwner && status == 'PENDING')
                                SwitchListTile.adaptive(
                                  contentPadding: EdgeInsets.zero,
                                  title: const Text(
                                    'Share My Contact Details',
                                    style: TextStyle(fontSize: 13),
                                  ),
                                  value: _shareOwnerContact,
                                  onChanged: (v) =>
                                      setState(() => _shareOwnerContact = v),
                                ),
                              Wrap(
                                spacing: 8,
                                runSpacing: 8,
                                children: [
                                  if (isOwner && status == 'PENDING') ...[
                                    ElevatedButton(
                                      onPressed: _acting
                                          ? null
                                          : () => _performAction('ACCEPT'),
                                      child: const Text('Accept'),
                                    ),
                                    OutlinedButton(
                                      onPressed: _acting
                                          ? null
                                          : () => _performAction('REJECT'),
                                      child: const Text(
                                        'Reject',
                                        style: TextStyle(
                                          color: Colors.redAccent,
                                        ),
                                      ),
                                    ),
                                  ],
                                  if (!isOwner && status == 'PENDING')
                                    OutlinedButton(
                                      onPressed: _acting
                                          ? null
                                          : () => _performAction('CANCEL'),
                                      child: const Text('Cancel Request'),
                                    ),
                                  if (isActive) ...[
                                    ElevatedButton(
                                      onPressed: _acting
                                          ? null
                                          : () => _performAction('COMPLETE'),
                                      child: const Text('Mark Completed'),
                                    ),
                                    OutlinedButton(
                                      onPressed: _acting
                                          ? null
                                          : () => _performAction('CLOSE'),
                                      child: const Text('Close Deal Room'),
                                    ),
                                  ],
                                ],
                              ),
                            ],
                          ),
                        ),
                      ),
                    ],
                    const SizedBox(height: 16),
                    Text(
                      'Deal Room Activity & Documents',
                      style: Theme.of(context).textTheme.titleMedium?.copyWith(
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    const SizedBox(height: 8),
                    if (activities.isEmpty)
                      const EmptyStateCard(
                        icon: Icons.forum_outlined,
                        title: 'No Activity Yet',
                        message:
                            'Messages and shared documents appear in this timeline.',
                      )
                    else
                      ...activities.whereType<Map>().map(
                        (a) => Padding(
                          padding: const EdgeInsets.only(bottom: 8),
                          child: Card(
                            child: ListTile(
                              leading: Icon(
                                a['document_id'] != null
                                    ? Icons.attach_file_rounded
                                    : Icons.chat_bubble_outline_rounded,
                                color: AppColors.gold,
                              ),
                              title: Text(
                                '${a['actor_name'] ?? ''} (${a['actor_company'] ?? 'Partner'})',
                                style: const TextStyle(
                                  fontWeight: FontWeight.w700,
                                  fontSize: 13,
                                ),
                              ),
                              subtitle: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(a['content']?.toString() ?? ''),
                                  if (a['original_filename'] != null)
                                    Text(
                                      'Document: ${a['original_filename']}',
                                      style: const TextStyle(
                                        color: AppColors.teal,
                                        fontSize: 12,
                                      ),
                                    ),
                                  Text(
                                    Formatters.dateTime(
                                      a['created_at']?.toString(),
                                    ),
                                    style: const TextStyle(
                                      fontSize: 10,
                                      color: AppColors.textMuted,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),
                      ),
                    if (isActive) ...[
                      const SizedBox(height: 12),
                      Card(
                        child: Padding(
                          padding: const EdgeInsets.all(14),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              TextField(
                                controller: _msgCtrl,
                                maxLines: 2,
                                decoration: const InputDecoration(
                                  labelText: 'Post Collaboration Note',
                                ),
                              ),
                              if (myDocs.isNotEmpty) ...[
                                const SizedBox(height: 10),
                                DropdownButtonFormField<String?>(
                                  initialValue: _selectedDocId,
                                  decoration: const InputDecoration(
                                    labelText:
                                        'Attach Owned Vault Document (Optional)',
                                  ),
                                  items: [
                                    const DropdownMenuItem<String?>(
                                      value: null,
                                      child: Text('No document attached'),
                                    ),
                                    ...myDocs.whereType<Map>().map(
                                      (d) => DropdownMenuItem<String?>(
                                        value: d['id']?.toString(),
                                        child: Text(
                                          d['original_filename']?.toString() ??
                                              'Document',
                                          overflow: TextOverflow.ellipsis,
                                        ),
                                      ),
                                    ),
                                  ],
                                  onChanged: (v) =>
                                      setState(() => _selectedDocId = v),
                                ),
                              ],
                              const SizedBox(height: 12),
                              ElevatedButton.icon(
                                onPressed: _posting ? null : _postUpdate,
                                icon: const Icon(Icons.send_rounded),
                                label: Text(
                                  _posting ? 'Posting...' : 'Post Update',
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ],
                  ],
                ),
              ),
      ),
    );
  }
}

class _ParticipantPrivacyCard extends StatelessWidget {
  final String title;
  final Map participant;

  const _ParticipantPrivacyCard({
    required this.title,
    required this.participant,
  });

  @override
  Widget build(BuildContext context) {
    final email = participant['email']?.toString();
    final phone = participant['phone']?.toString();
    final hasContact = email != null || phone != null;

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              title.toUpperCase(),
              style: const TextStyle(
                fontSize: 10,
                color: AppColors.textMuted,
                fontWeight: FontWeight.w700,
              ),
            ),
            const SizedBox(height: 4),
            Text(
              '${participant['name'] ?? ''} • ${participant['company'] ?? ''}',
              style: const TextStyle(fontWeight: FontWeight.w800),
            ),
            const SizedBox(height: 6),
            if (hasContact) ...[
              if (email != null) Text('Email: $email'),
              if (phone != null) Text('Phone: $phone'),
            ] else
              const Row(
                children: [
                  Icon(
                    Icons.lock_outline,
                    size: 14,
                    color: AppColors.textMuted,
                  ),
                  SizedBox(width: 6),
                  Expanded(
                    child: Text(
                      'Direct contact hidden per partner privacy policy',
                      style: TextStyle(
                        fontSize: 12,
                        color: AppColors.textMuted,
                      ),
                    ),
                  ),
                ],
              ),
          ],
        ),
      ),
    );
  }
}
