import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../shared/services/auth_provider.dart';
import '../../theme/app_theme.dart';
import '../mediator/mediator_hub_screen.dart';
import '../notifications/notifications_screen.dart';
import '../profile/profile_screen.dart';
import 'vendor_dashboard_screen.dart';
import 'vendor_properties_screen.dart';
import 'vendor_workflow_screen.dart';

/// Approved Vendor & Mediator navigation shell:
/// Dashboard, Properties, Mediators, Workflow (Leads/Visits/Bookings), Profile.
class VendorShell extends StatefulWidget {
  const VendorShell({super.key});

  @override
  State<VendorShell> createState() => _VendorShellState();
}

class _VendorShellState extends State<VendorShell> {
  int _index = 0;

  @override
  Widget build(BuildContext context) {
    final user = context.watch<AuthProvider>().user;
    final titles = [
      'Vendor Overview',
      'My Properties',
      'Mediator Network',
      'Leads & Visits',
      'Partner Profile',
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
            VendorDashboardScreen(
              onOpenProperties: () => setState(() => _index = 1),
              onOpenMediators: () => setState(() => _index = 2),
              onOpenWorkflow: () => setState(() => _index = 3),
            ),
            const VendorPropertiesScreen(),
            const MediatorHubScreen(),
            const VendorWorkflowScreen(),
            ProfileScreen(
              onOpenMediatorPrivacy: () => setState(() => _index = 2),
            ),
          ],
        ),
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _index,
        onDestinationSelected: (i) => setState(() => _index = i),
        destinations: [
          const NavigationDestination(
            icon: Icon(Icons.dashboard_outlined),
            selectedIcon: Icon(Icons.dashboard_rounded),
            label: 'Overview',
          ),
          const NavigationDestination(
            icon: Icon(Icons.apartment_outlined),
            selectedIcon: Icon(Icons.apartment_rounded),
            label: 'Properties',
          ),
          NavigationDestination(
            icon: Badge(
              isLabelVisible: (user?.pendingConnectionRequests ?? 0) > 0,
              label: Text('${user?.pendingConnectionRequests ?? 0}'),
              child: const Icon(Icons.handshake_outlined),
            ),
            selectedIcon: const Icon(Icons.handshake_rounded),
            label: 'Mediators',
          ),
          const NavigationDestination(
            icon: Icon(Icons.assignment_outlined),
            selectedIcon: Icon(Icons.assignment_rounded),
            label: 'Workflow',
          ),
          const NavigationDestination(
            icon: Icon(Icons.person_outline_rounded),
            selectedIcon: Icon(Icons.person_rounded),
            label: 'Profile',
          ),
        ],
      ),
    );
  }
}
