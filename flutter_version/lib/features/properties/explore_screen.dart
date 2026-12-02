import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/config/app_config.dart';
import '../../core/utils/formatters.dart';
import '../../shared/models/property_model.dart';
import '../../shared/services/auth_provider.dart';
import '../../shared/services/marketplace_service.dart';
import '../../shared/widgets/common_widgets.dart';
import '../../theme/app_theme.dart';
import '../authentication/auth_screen.dart';
import 'property_detail_screen.dart';

/// Responsive Property Explorer with keyword/location search, category chips,
/// listing purpose, price min/max, bedrooms filter, sorting, and pagination.
class ExploreScreen extends StatefulWidget {
  final bool standalone;

  const ExploreScreen({super.key, this.standalone = false});

  @override
  State<ExploreScreen> createState() => _ExploreScreenState();
}

class _ExploreScreenState extends State<ExploreScreen> {
  final _searchCtrl = TextEditingController();
  final _locationCtrl = TextEditingController();
  String _category = 'All';
  String _purpose = 'ALL';
  String _sort = 'newest';
  String _minPrice = '';
  String _maxPrice = '';
  String _bedrooms = '';
  int _page = 1;
  int _total = 0;
  bool _loading = true;
  String? _error;
  List<PropertyItem> _items = const [];

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load(resetPage: true));
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    _locationCtrl.dispose();
    super.dispose();
  }

  Future<void> _load({bool resetPage = false}) async {
    if (resetPage) _page = 1;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final res = await context.read<MarketplaceService>().fetchProperties(
        q: _searchCtrl.text,
        location: _locationCtrl.text,
        category: _category,
        listingPurpose: _purpose,
        sort: _sort,
        minPrice: _minPrice,
        maxPrice: _maxPrice,
        bedrooms: _bedrooms,
        page: _page,
        limit: 12,
      );
      if (!mounted) return;
      setState(() {
        _items = res.properties;
        _total = res.total;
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

  Future<void> _toggleWishlist(PropertyItem prop) async {
    final auth = context.read<AuthProvider>();
    if (!auth.isAuthenticated) {
      Navigator.of(
        context,
      ).push(MaterialPageRoute<void>(builder: (_) => const AuthScreen()));
      return;
    }
    final service = context.read<MarketplaceService>();
    try {
      if (prop.inWishlist) {
        await service.removeFromWishlist(prop.id);
      } else {
        await service.addToWishlist(prop.id);
      }
      await _load();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  void _openFiltersSheet() {
    final minCtrl = TextEditingController(text: _minPrice);
    final maxCtrl = TextEditingController(text: _maxPrice);
    final bedCtrl = TextEditingController(text: _bedrooms);
    String purpose = _purpose;
    String sort = _sort;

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
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  'Refine Search Filters',
                  style: Theme.of(
                    ctx,
                  ).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w800),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _locationCtrl,
                  decoration: const InputDecoration(
                    labelText: 'City, District, or Locality',
                  ),
                ),
                const SizedBox(height: 10),
                DropdownButtonFormField<String>(
                  initialValue: purpose,
                  decoration: const InputDecoration(
                    labelText: 'Listing Purpose',
                  ),
                  items: ['ALL', ...AppConfig.listingPurposes]
                      .map((p) => DropdownMenuItem(value: p, child: Text(p)))
                      .toList(),
                  onChanged: (v) {
                    if (v != null) setModalState(() => purpose = v);
                  },
                ),
                const SizedBox(height: 10),
                DropdownButtonFormField<String>(
                  initialValue: sort,
                  decoration: const InputDecoration(labelText: 'Sort Order'),
                  items: const [
                    DropdownMenuItem(value: 'newest', child: Text('Newest')),
                    DropdownMenuItem(
                      value: 'price_asc',
                      child: Text('Price: Low to High'),
                    ),
                    DropdownMenuItem(
                      value: 'price_desc',
                      child: Text('Price: High to Low'),
                    ),
                    DropdownMenuItem(
                      value: 'popular',
                      child: Text('Most Viewed'),
                    ),
                  ],
                  onChanged: (v) {
                    if (v != null) setModalState(() => sort = v);
                  },
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: minCtrl,
                        keyboardType: TextInputType.number,
                        decoration: const InputDecoration(
                          labelText: 'Min Price (₹)',
                        ),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: TextField(
                        controller: maxCtrl,
                        keyboardType: TextInputType.number,
                        decoration: const InputDecoration(
                          labelText: 'Max Price (₹)',
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: bedCtrl,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(
                    labelText: 'Minimum Bedrooms (e.g. 2, 3)',
                  ),
                ),
                const SizedBox(height: 16),
                Row(
                  children: [
                    Expanded(
                      child: OutlinedButton(
                        onPressed: () {
                          _locationCtrl.clear();
                          setState(() {
                            _purpose = 'ALL';
                            _sort = 'newest';
                            _minPrice = '';
                            _maxPrice = '';
                            _bedrooms = '';
                            _category = 'All';
                          });
                          Navigator.pop(ctx);
                          _load(resetPage: true);
                        },
                        child: const Text('Reset All'),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: ElevatedButton(
                        onPressed: () {
                          setState(() {
                            _purpose = purpose;
                            _sort = sort;
                            _minPrice = minCtrl.text.trim();
                            _maxPrice = maxCtrl.text.trim();
                            _bedrooms = bedCtrl.text.trim();
                          });
                          Navigator.pop(ctx);
                          _load(resetPage: true);
                        },
                        child: const Text('Apply Filters'),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildBody() {
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
          child: Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _searchCtrl,
                  textInputAction: TextInputAction.search,
                  onSubmitted: (_) => _load(resetPage: true),
                  decoration: InputDecoration(
                    hintText: 'Search project, city, landmark...',
                    prefixIcon: const Icon(Icons.search_rounded),
                    suffixIcon: _searchCtrl.text.isNotEmpty
                        ? IconButton(
                            onPressed: () {
                              _searchCtrl.clear();
                              _load(resetPage: true);
                            },
                            icon: const Icon(Icons.clear_rounded),
                          )
                        : null,
                  ),
                ),
              ),
              const SizedBox(width: 8),
              IconButton.filledTonal(
                tooltip: 'Filters & Sort',
                onPressed: _openFiltersSheet,
                icon: const Icon(Icons.tune_rounded),
              ),
            ],
          ),
        ),
        SizedBox(
          height: 40,
          child: ListView.separated(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            scrollDirection: Axis.horizontal,
            itemCount: AppConfig.propertyCategories.length,
            separatorBuilder: (_, _) => const SizedBox(width: 8),
            itemBuilder: (_, idx) {
              final cat = AppConfig.propertyCategories[idx];
              return ChoiceChip(
                label: Text(cat),
                selected: _category == cat,
                onSelected: (_) {
                  setState(() => _category = cat);
                  _load(resetPage: true);
                },
              );
            },
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 4),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                '$_total verified listing${_total == 1 ? '' : 's'}',
                style: const TextStyle(
                  fontSize: 12,
                  color: AppColors.textMuted,
                  fontWeight: FontWeight.w600,
                ),
              ),
              if (_page > 1 || _items.length >= 12)
                Row(
                  children: [
                    IconButton(
                      visualDensity: VisualDensity.compact,
                      onPressed: _page > 1
                          ? () {
                              setState(() => _page -= 1);
                              _load();
                            }
                          : null,
                      icon: const Icon(Icons.chevron_left),
                    ),
                    Text('Pg $_page', style: const TextStyle(fontSize: 12)),
                    IconButton(
                      visualDensity: VisualDensity.compact,
                      onPressed: (_page * 12) < _total
                          ? () {
                              setState(() => _page += 1);
                              _load();
                            }
                          : null,
                      icon: const Icon(Icons.chevron_right),
                    ),
                  ],
                ),
            ],
          ),
        ),
        Expanded(
          child: RefreshIndicator(
            onRefresh: () => _load(),
            child: _loading
                ? const Padding(
                    padding: EdgeInsets.all(16),
                    child: SkeletonListPlaceholder(count: 4),
                  )
                : _error != null
                ? ListView(
                    padding: const EdgeInsets.all(16),
                    children: [
                      ErrorRetryCard(message: _error!, onRetry: () => _load()),
                    ],
                  )
                : _items.isEmpty
                ? ListView(
                    padding: const EdgeInsets.all(16),
                    children: [
                      EmptyStateCard(
                        icon: Icons.search_off_rounded,
                        title: 'No Properties Match',
                        message:
                            'Try clearing filters or broadening your location search.',
                        action: OutlinedButton(
                          onPressed: () {
                            _searchCtrl.clear();
                            _locationCtrl.clear();
                            setState(() {
                              _category = 'All';
                              _purpose = 'ALL';
                              _minPrice = '';
                              _maxPrice = '';
                              _bedrooms = '';
                            });
                            _load(resetPage: true);
                          },
                          child: const Text('Clear Filters'),
                        ),
                      ),
                    ],
                  )
                : LayoutBuilder(
                    builder: (ctx, constraints) {
                      final columns = constraints.maxWidth >= 700 ? 2 : 1;
                      if (columns == 1) {
                        return ListView.separated(
                          padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
                          itemCount: _items.length,
                          separatorBuilder: (_, _) =>
                              const SizedBox(height: 12),
                          itemBuilder: (_, idx) => _PropertyCard(
                            property: _items[idx],
                            onTap: () => _openDetail(_items[idx]),
                            onWishlist: () => _toggleWishlist(_items[idx]),
                          ),
                        );
                      }
                      return GridView.builder(
                        padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
                        gridDelegate:
                            const SliverGridDelegateWithFixedCrossAxisCount(
                              crossAxisCount: 2,
                              mainAxisSpacing: 12,
                              crossAxisSpacing: 12,
                              childAspectRatio: 0.92,
                            ),
                        itemCount: _items.length,
                        itemBuilder: (_, idx) => _PropertyCard(
                          property: _items[idx],
                          onTap: () => _openDetail(_items[idx]),
                          onWishlist: () => _toggleWishlist(_items[idx]),
                        ),
                      );
                    },
                  ),
          ),
        ),
      ],
    );
  }

  void _openDetail(PropertyItem item) {
    Navigator.of(context)
        .push(
          MaterialPageRoute<void>(
            builder: (_) => PropertyDetailScreen(propertyId: item.id),
          ),
        )
        .then((_) => _load());
  }

  @override
  Widget build(BuildContext context) {
    if (widget.standalone) {
      return Scaffold(
        appBar: AppBar(title: const Text('Explore Properties')),
        body: SafeArea(child: _buildBody()),
      );
    }
    return _buildBody();
  }
}

class _PropertyCard extends StatelessWidget {
  final PropertyItem property;
  final VoidCallback onTap;
  final VoidCallback onWishlist;

  const _PropertyCard({
    required this.property,
    required this.onTap,
    required this.onWishlist,
  });

  @override
  Widget build(BuildContext context) {
    return Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Stack(
              children: [
                AuthenticatedNetworkImage(
                  url: property.primaryImage,
                  height: 176,
                  borderRadius: BorderRadius.zero,
                ),
                Positioned(
                  top: 10,
                  left: 10,
                  child: StatusBadge(status: property.listingPurpose),
                ),
                if (property.isFeatured)
                  Positioned(
                    top: 10,
                    right: 54,
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 8,
                        vertical: 4,
                      ),
                      decoration: BoxDecoration(
                        color: AppColors.navyDeep.withValues(alpha: 0.86),
                        borderRadius: BorderRadius.circular(999),
                        border: Border.all(color: AppColors.gold),
                      ),
                      child: const Text(
                        'FEATURED',
                        style: TextStyle(
                          fontSize: 10,
                          color: AppColors.goldSoft,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                    ),
                  ),
                Positioned(
                  top: 6,
                  right: 6,
                  child: Material(
                    color: AppColors.navyDeep.withValues(alpha: 0.72),
                    shape: const CircleBorder(),
                    child: IconButton(
                      visualDensity: VisualDensity.compact,
                      onPressed: onWishlist,
                      icon: Icon(
                        property.inWishlist
                            ? Icons.favorite_rounded
                            : Icons.favorite_border_rounded,
                        color: property.inWishlist
                            ? Colors.redAccent
                            : Colors.white,
                        size: 20,
                      ),
                    ),
                  ),
                ),
              ],
            ),
            Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    property.category,
                    style: const TextStyle(
                      fontSize: 11,
                      color: AppColors.gold,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    property.title,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Row(
                    children: [
                      const Icon(
                        Icons.location_on_outlined,
                        size: 14,
                        color: AppColors.textMuted,
                      ),
                      const SizedBox(width: 4),
                      Expanded(
                        child: Text(
                          '${property.locality}, ${property.city}',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            fontSize: 12,
                            color: AppColors.textMuted,
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        Formatters.currency(property.totalPrice),
                        style: const TextStyle(
                          fontSize: 17,
                          fontWeight: FontWeight.w800,
                          color: AppColors.gold,
                        ),
                      ),
                      Text(
                        '${property.totalArea.toStringAsFixed(0)} ${property.areaUnit}${property.bedrooms != null ? ' • ${property.bedrooms} BHK' : ''}',
                        style: const TextStyle(
                          fontSize: 12,
                          color: AppColors.textMuted,
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
