import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../shared/services/auth_provider.dart';
import '../../theme/app_theme.dart';
import '../notifications/notifications_screen.dart';
import 'admin_approvals_screen.dart';
import 'admin_dashboard_screen.dart';
import 'admin_operations_screen.dart';
import 'admin_system_screen.dart';

/// Admin Governance Portal shell: Overview, Approvals, Operations, System.
class AdminShell extends StatefulWidget {
  const AdminShell({super.key});

  @override
  State<AdminShell> createState() => _AdminShellState();
}

class _AdminShellState extends State<AdminShell> {
  int _index = 0;

  @override
  Widget build(BuildContext context) {
    final user = context.watch<AuthProvider>().user;
    final titles = [
      'Admin Control Center',
      'Approvals Queue',
      'Platform Operations',
      'System & RBAC',
    ];

    return Scaffold(
      appBar: AppBar(
        title: Text(titles[_index]),
        actions: [
          IconButton(
            tooltip: 'Notifications',
            onPressed: () => Navigator.of(context).push(
              MaterialPageRoute<void>(
                builder: (_) => const NotificationsScreen(),
              ),
            ),
            icon: Badge(
              isLabelVisible: (user?.unreadNotifications ?? 0) > 0,
              label: Text('${user?.unreadNotifications ?? 0}'),
              backgroundColor: AppColors.gold,
              textColor: AppColors.navyDeep,
              child: const Icon(Icons.notifications_outlined),
            ),
          ),
        ],
      ),
      body: SafeArea(
        child: IndexedStack(
          index: _index,
          children: [
            AdminDashboardScreen(
              onOpenApprovals: () => setState(() => _index = 1),
              onOpenOperations: () => setState(() => _index = 2),
            ),
            const AdminApprovalsScreen(),
            const AdminOperationsScreen(),
            const AdminSystemScreen(),
          ],
        ),
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _index,
        onDestinationSelected: (i) => setState(() => _index = i),
        destinations: const [
          NavigationDestination(
            icon: Icon(Icons.shield_outlined),
            selectedIcon: Icon(Icons.shield_rounded),
            label: 'Overview',
          ),
          NavigationDestination(
            icon: Icon(Icons.fact_check_outlined),
            selectedIcon: Icon(Icons.fact_check_rounded),
            label: 'Approvals',
          ),
          NavigationDestination(
            icon: Icon(Icons.tune_outlined),
            selectedIcon: Icon(Icons.tune_rounded),
            label: 'Operations',
          ),
          NavigationDestination(
            icon: Icon(Icons.analytics_outlined),
            selectedIcon: Icon(Icons.analytics_rounded),
            label: 'System',
          ),
        ],
      ),
    );
  }
}
