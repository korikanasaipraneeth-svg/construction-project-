import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../shared/services/auth_provider.dart';
import '../../theme/app_theme.dart';
import '../notifications/notifications_screen.dart';
import '../profile/profile_screen.dart';
import '../properties/explore_screen.dart';
import 'user_activity_screen.dart';
import 'user_home_screen.dart';

/// Authenticated Buyer (Customer) navigation shell: Home, Explore, Activity, Profile.
class UserShell extends StatefulWidget {
  const UserShell({super.key});

  @override
  State<UserShell> createState() => _UserShellState();
}

class _UserShellState extends State<UserShell> {
  int _index = 0;

  @override
  Widget build(BuildContext context) {
    final user = context.watch<AuthProvider>().user;
    final titles = ['Buyer Home', 'Explore Listings', 'My Activity', 'Profile'];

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
            UserHomeScreen(
              onExploreTap: () => setState(() => _index = 1),
              onActivityTap: () => setState(() => _index = 2),
            ),
            const ExploreScreen(),
            const UserActivityScreen(),
            const ProfileScreen(),
          ],
        ),
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _index,
        onDestinationSelected: (i) => setState(() => _index = i),
        destinations: const [
          NavigationDestination(
            icon: Icon(Icons.home_outlined),
            selectedIcon: Icon(Icons.home_rounded),
            label: 'Home',
          ),
          NavigationDestination(
            icon: Icon(Icons.search_outlined),
            selectedIcon: Icon(Icons.search_rounded),
            label: 'Explore',
          ),
          NavigationDestination(
            icon: Icon(Icons.bookmark_border_rounded),
            selectedIcon: Icon(Icons.bookmark_rounded),
            label: 'Activity',
          ),
          NavigationDestination(
            icon: Icon(Icons.person_outline_rounded),
            selectedIcon: Icon(Icons.person_rounded),
            label: 'Profile',
          ),
        ],
      ),
    );
  }
}
