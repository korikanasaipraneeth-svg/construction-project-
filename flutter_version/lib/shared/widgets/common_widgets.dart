import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/config/app_config.dart';
import '../../theme/app_theme.dart';
import '../services/auth_provider.dart';

class StatusBadge extends StatelessWidget {
  final String status;

  const StatusBadge({super.key, required this.status});

  @override
  Widget build(BuildContext context) {
    final upper = status.toUpperCase();
    Color bg;
    Color fg;

    if ([
      'APPROVED',
      'PUBLISHED',
      'CONFIRMED',
      'COMPLETED',
      'ACTIVE',
      'PAID',
      'ACCEPTED',
      'CONNECTED',
      'RESOLVED',
    ].contains(upper)) {
      bg = AppColors.teal.withValues(alpha: 0.14);
      fg = AppColors.teal;
    } else if ([
      'PENDING',
      'PENDING_APPROVAL',
      'REQUESTED',
      'RESCHEDULED',
      'IN_PROGRESS',
      'DOCUMENTS_REQUIRED',
      'RESERVED',
    ].contains(upper)) {
      bg = AppColors.gold.withValues(alpha: 0.16);
      fg = AppColors.goldDark;
    } else if ([
      'REJECTED',
      'SUSPENDED',
      'CANCELLED',
      'WITHDRAWN',
      'LOST',
      'NO_SHOW',
    ].contains(upper)) {
      bg = Colors.red.withValues(alpha: 0.12);
      fg = Colors.red.shade600;
    } else {
      bg = Colors.blueGrey.withValues(alpha: 0.12);
      fg = Colors.blueGrey.shade600;
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: fg.withValues(alpha: 0.35)),
      ),
      child: Text(
        upper.replaceAll('_', ' '),
        style: TextStyle(
          fontSize: 10,
          fontWeight: FontWeight.w700,
          letterSpacing: 0.4,
          color: fg,
        ),
      ),
    );
  }
}

class KpiCard extends StatelessWidget {
  final String label;
  final String value;
  final IconData icon;
  final Color accent;
  final VoidCallback? onTap;

  const KpiCard({
    super.key,
    required this.label,
    required this.value,
    required this.icon,
    this.accent = AppColors.gold,
    this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(18),
      child: Card(
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(
                    child: Text(
                      label.toUpperCase(),
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(context).textTheme.labelSmall?.copyWith(
                        color: AppColors.textMuted,
                        fontWeight: FontWeight.w700,
                        letterSpacing: 0.6,
                      ),
                    ),
                  ),
                  Container(
                    width: 34,
                    height: 34,
                    decoration: BoxDecoration(
                      color: accent.withValues(alpha: 0.14),
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Icon(icon, size: 18, color: accent),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Text(
                value,
                style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                  fontWeight: FontWeight.w800,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class EmptyStateCard extends StatelessWidget {
  final IconData icon;
  final String title;
  final String message;
  final Widget? action;

  const EmptyStateCard({
    super.key,
    required this.icon,
    required this.title,
    required this.message,
    this.action,
  });

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 28),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 52,
              height: 52,
              decoration: BoxDecoration(
                color: AppColors.gold.withValues(alpha: 0.14),
                shape: BoxShape.circle,
              ),
              child: Icon(icon, size: 26, color: AppColors.gold),
            ),
            const SizedBox(height: 12),
            Text(
              title,
              textAlign: TextAlign.center,
              style: Theme.of(
                context,
              ).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700),
            ),
            const SizedBox(height: 6),
            Text(
              message,
              textAlign: TextAlign.center,
              style: Theme.of(
                context,
              ).textTheme.bodySmall?.copyWith(color: AppColors.textMuted),
            ),
            if (action != null) ...[const SizedBox(height: 14), action!],
          ],
        ),
      ),
    );
  }
}

class ErrorRetryCard extends StatelessWidget {
  final String message;
  final VoidCallback onRetry;

  const ErrorRetryCard({
    super.key,
    required this.message,
    required this.onRetry,
  });

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(
              Icons.cloud_off_rounded,
              size: 34,
              color: Colors.redAccent,
            ),
            const SizedBox(height: 10),
            Text(
              message,
              textAlign: TextAlign.center,
              style: Theme.of(context).textTheme.bodyMedium,
            ),
            const SizedBox(height: 14),
            OutlinedButton.icon(
              onPressed: onRetry,
              icon: const Icon(Icons.refresh_rounded, size: 18),
              label: const Text('Retry'),
            ),
          ],
        ),
      ),
    );
  }
}

class SkeletonListPlaceholder extends StatelessWidget {
  final int count;

  const SkeletonListPlaceholder({super.key, this.count = 3});

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final boxColor = isDark
        ? Colors.white.withValues(alpha: 0.06)
        : Colors.black.withValues(alpha: 0.06);

    return ListView.separated(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      itemCount: count,
      separatorBuilder: (_, _) => const SizedBox(height: 12),
      itemBuilder: (_, _) => Card(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(height: 12, width: 110, color: boxColor),
              const SizedBox(height: 10),
              Container(height: 18, width: double.infinity, color: boxColor),
              const SizedBox(height: 8),
              Container(height: 14, width: 180, color: boxColor),
            ],
          ),
        ),
      ),
    );
  }
}

class AuthenticatedNetworkImage extends StatelessWidget {
  final String? url;
  final double height;
  final double? width;
  final BorderRadius? borderRadius;

  const AuthenticatedNetworkImage({
    super.key,
    required this.url,
    this.height = 170,
    this.width,
    this.borderRadius,
  });

  @override
  Widget build(BuildContext context) {
    final baseUrl = context.read<AuthProvider>().baseUrl;
    final resolved = AppConfig.resolveMediaUrl(url, baseUrl);
    final radius = borderRadius ?? BorderRadius.circular(14);

    if (resolved.isEmpty) {
      return ClipRRect(
        borderRadius: radius,
        child: Image.asset(
          'assets/images/emblem_building.png',
          height: height,
          width: width ?? double.infinity,
          fit: BoxFit.cover,
        ),
      );
    }

    return ClipRRect(
      borderRadius: radius,
      child: Image.network(
        resolved,
        height: height,
        width: width ?? double.infinity,
        fit: BoxFit.cover,
        errorBuilder: (_, _, _) => Image.asset(
          'assets/images/hero_poster.webp',
          height: height,
          width: width ?? double.infinity,
          fit: BoxFit.cover,
        ),
      ),
    );
  }
}

Future<void> showServerConfigSheet(BuildContext context) async {
  final auth = context.read<AuthProvider>();
  final controller = TextEditingController(text: auth.baseUrl);
  String? errorText;
  String? healthInfo;
  bool testing = false;

  await showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    showDragHandle: true,
    builder: (ctx) => StatefulBuilder(
      builder: (ctx, setState) => Padding(
        padding: EdgeInsets.fromLTRB(
          20,
          8,
          20,
          MediaQuery.of(ctx).viewInsets.bottom + 24,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Backend API Connection',
              style: Theme.of(
                ctx,
              ).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w800),
            ),
            const SizedBox(height: 6),
            Text(
              'Connects directly to your running Next.js API server. Use 10.0.2.2:3000 for Android Emulator or HTTPS for production.',
              style: Theme.of(
                ctx,
              ).textTheme.bodySmall?.copyWith(color: AppColors.textMuted),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: controller,
              keyboardType: TextInputType.url,
              decoration: InputDecoration(
                labelText: 'Server Base URL',
                hintText: 'http://10.0.2.2:3000',
                errorText: errorText,
              ),
            ),
            const SizedBox(height: 8),
            Wrap(
              spacing: 8,
              children: [
                ActionChip(
                  label: const Text('Emulator (10.0.2.2)'),
                  onPressed: () => controller.text = 'http://10.0.2.2:3000',
                ),
                ActionChip(
                  label: const Text('Localhost (adb reverse)'),
                  onPressed: () => controller.text = 'http://127.0.0.1:3000',
                ),
              ],
            ),
            if (healthInfo != null) ...[
              const SizedBox(height: 10),
              Text(
                healthInfo!,
                style: const TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                  color: AppColors.teal,
                ),
              ),
            ],
            const SizedBox(height: 14),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton(
                    onPressed: testing
                        ? null
                        : () async {
                            setState(() {
                              testing = true;
                              errorText = null;
                              healthInfo = null;
                            });
                            try {
                              await auth.updateBaseUrl(controller.text);
                              final ok = await auth.checkBackendHealth();
                              setState(() {
                                healthInfo = ok
                                    ? 'Connected! PostgreSQL & API healthy.'
                                    : 'Server reached, health returned non-ok.';
                              });
                            } catch (e) {
                              setState(() {
                                errorText = e.toString();
                              });
                            } finally {
                              setState(() => testing = false);
                            }
                          },
                    child: Text(testing ? 'Testing...' : 'Test & Save'),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: ElevatedButton(
                    onPressed: () async {
                      try {
                        await auth.updateBaseUrl(controller.text);
                        if (ctx.mounted) Navigator.pop(ctx);
                      } catch (e) {
                        setState(() => errorText = e.toString());
                      }
                    },
                    child: const Text('Save'),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    ),
  );
}
