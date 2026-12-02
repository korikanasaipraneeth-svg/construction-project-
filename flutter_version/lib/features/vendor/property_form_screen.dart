import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/config/app_config.dart';
import '../../core/utils/formatters.dart';
import '../../shared/models/property_model.dart';
import '../../shared/services/marketplace_service.dart';
import '../../theme/app_theme.dart';

/// Create or edit a Vendor Property listing.
/// Enforces server governance: vendor can save as DRAFT or submit for
/// PENDING_APPROVAL; vendors can never self-publish.
class PropertyFormScreen extends StatefulWidget {
  final PropertyItem? editing;

  const PropertyFormScreen({super.key, this.editing});

  @override
  State<PropertyFormScreen> createState() => _PropertyFormScreenState();
}

class _PropertyFormScreenState extends State<PropertyFormScreen> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _title;
  late final TextEditingController _propertyType;
  late final TextEditingController _state;
  late final TextEditingController _district;
  late final TextEditingController _city;
  late final TextEditingController _locality;
  late final TextEditingController _pincode;
  late final TextEditingController _address;
  late final TextEditingController _area;
  late final TextEditingController _price;
  late final TextEditingController _bedrooms;
  late final TextEditingController _bathrooms;
  late final TextEditingController _facing;
  late final TextEditingController _amenities;
  late final TextEditingController _description;

  String _category = AppConfig.creatableCategories.first;
  String _purpose = AppConfig.listingPurposes.first;
  String _areaUnit = AppConfig.areaUnits.first;
  bool _negotiable = false;
  bool _saving = false;
  bool _uploadingMedia = false;
  final List<Map<String, dynamic>> _uploadedMedia = [];

  @override
  void initState() {
    super.initState();
    final e = widget.editing;
    _title = TextEditingController(text: e?.title ?? '');
    _propertyType = TextEditingController(
      text: e?.propertyType ?? 'Luxury Villa',
    );
    _state = TextEditingController(text: e?.state ?? 'Telangana');
    _district = TextEditingController(text: e?.district ?? 'Hyderabad');
    _city = TextEditingController(text: e?.city ?? 'Hyderabad');
    _locality = TextEditingController(text: e?.locality ?? '');
    _pincode = TextEditingController(text: e?.pincode ?? '');
    _address = TextEditingController(text: e?.fullAddress ?? '');
    _area = TextEditingController(
      text: e != null ? e.totalArea.toStringAsFixed(0) : '',
    );
    _price = TextEditingController(
      text: e != null ? e.totalPrice.toStringAsFixed(0) : '',
    );
    _bedrooms = TextEditingController(text: e?.bedrooms?.toString() ?? '');
    _bathrooms = TextEditingController(text: e?.bathrooms?.toString() ?? '');
    _facing = TextEditingController(text: e?.facing ?? 'East');
    _amenities = TextEditingController(text: e?.amenities.join(', ') ?? '');
    _description = TextEditingController(text: e?.description ?? '');

    if (e != null) {
      if (AppConfig.creatableCategories.contains(e.category)) {
        _category = e.category;
      }
      if (AppConfig.listingPurposes.contains(e.listingPurpose)) {
        _purpose = e.listingPurpose;
      }
      if (AppConfig.areaUnits.contains(e.areaUnit)) {
        _areaUnit = e.areaUnit;
      }
      _negotiable = e.negotiable;
    }
  }

  @override
  void dispose() {
    _title.dispose();
    _propertyType.dispose();
    _state.dispose();
    _district.dispose();
    _city.dispose();
    _locality.dispose();
    _pincode.dispose();
    _address.dispose();
    _area.dispose();
    _price.dispose();
    _bedrooms.dispose();
    _bathrooms.dispose();
    _facing.dispose();
    _amenities.dispose();
    _description.dispose();
    super.dispose();
  }

  Future<void> _pickImage() async {
    final service = context.read<MarketplaceService>();
    final result = await FilePicker.platform.pickFiles(type: FileType.image);
    if (result == null || result.files.isEmpty) return;
    final file = result.files.first;
    if (file.path == null || file.path!.isEmpty) return;

    setState(() => _uploadingMedia = true);
    try {
      final doc = await service.uploadDocument(
        filePath: file.path!,
        fileName: file.name,
        category: 'property_media',
      );
      if (!mounted) return;
      setState(() {
        _uploadedMedia.add({
          'mediaType': 'IMAGE',
          'documentId': doc.id,
          'caption': file.name,
          'isPrimary': _uploadedMedia.isEmpty,
        });
      });
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text(e.toString())));
    } finally {
      if (mounted) setState(() => _uploadingMedia = false);
    }
  }

  Future<void> _submit({required bool submitForApproval}) async {
    if (!_formKey.currentState!.validate()) return;
    final areaVal = double.tryParse(_area.text.trim()) ?? 0;
    final priceVal = double.tryParse(_price.text.trim()) ?? -1;
    if (areaVal <= 0 || priceVal < 0) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Enter valid positive area and price.')),
      );
      return;
    }

    setState(() => _saving = true);
    try {
      final payload = <String, dynamic>{
        'title': _title.text.trim(),
        'category': _category,
        'listingPurpose': _purpose,
        'propertyType': _propertyType.text.trim(),
        'country': 'India',
        'state': _state.text.trim(),
        'district': _district.text.trim(),
        'city': _city.text.trim(),
        'locality': _locality.text.trim(),
        'pincode': _pincode.text.trim(),
        'fullAddress': _address.text.trim(),
        'totalArea': areaVal,
        'areaUnit': _areaUnit,
        'facing': _facing.text.trim(),
        if (int.tryParse(_bedrooms.text.trim()) != null)
          'bedrooms': int.parse(_bedrooms.text.trim()),
        if (int.tryParse(_bathrooms.text.trim()) != null)
          'bathrooms': int.parse(_bathrooms.text.trim()),
        'totalPrice': priceVal,
        'negotiable': _negotiable,
        'amenities': _amenities.text
            .split(',')
            .map((e) => e.trim())
            .where((e) => e.isNotEmpty)
            .toList(),
        'description': _description.text.trim(),
        if (_uploadedMedia.isNotEmpty) 'media': _uploadedMedia,
        'submitForApproval': submitForApproval,
      };

      await context.read<MarketplaceService>().saveVendorProperty(
        payload,
        editingId: widget.editing?.id,
      );
      if (!mounted) return;
      Navigator.of(context).pop(true);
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
    return Scaffold(
      appBar: AppBar(
        title: Text(widget.editing == null ? 'New Property' : 'Edit Property'),
      ),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 36),
          child: Form(
            key: _formKey,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                TextFormField(
                  controller: _title,
                  decoration: const InputDecoration(
                    labelText: 'Listing Title *',
                  ),
                  validator: (v) =>
                      InputValidators.requiredText(v, 'Title', min: 4),
                ),
                const SizedBox(height: 10),
                DropdownButtonFormField<String>(
                  initialValue: _category,
                  decoration: const InputDecoration(labelText: 'Category *'),
                  items: AppConfig.creatableCategories
                      .map((c) => DropdownMenuItem(value: c, child: Text(c)))
                      .toList(),
                  onChanged: (v) {
                    if (v != null) setState(() => _category = v);
                  },
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: DropdownButtonFormField<String>(
                        initialValue: _purpose,
                        decoration: const InputDecoration(
                          labelText: 'Purpose *',
                        ),
                        items: AppConfig.listingPurposes
                            .map(
                              (p) => DropdownMenuItem(value: p, child: Text(p)),
                            )
                            .toList(),
                        onChanged: (v) {
                          if (v != null) setState(() => _purpose = v);
                        },
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: TextFormField(
                        controller: _propertyType,
                        decoration: const InputDecoration(
                          labelText: 'Property Type *',
                        ),
                        validator: (v) =>
                            InputValidators.requiredText(v, 'Type'),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: TextFormField(
                        controller: _state,
                        decoration: const InputDecoration(labelText: 'State *'),
                        validator: (v) =>
                            InputValidators.requiredText(v, 'State'),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: TextFormField(
                        controller: _city,
                        decoration: const InputDecoration(labelText: 'City *'),
                        validator: (v) =>
                            InputValidators.requiredText(v, 'City'),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: TextFormField(
                        controller: _locality,
                        decoration: const InputDecoration(
                          labelText: 'Locality *',
                        ),
                        validator: (v) =>
                            InputValidators.requiredText(v, 'Locality'),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: TextFormField(
                        controller: _pincode,
                        decoration: const InputDecoration(labelText: 'Pincode'),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                TextFormField(
                  controller: _address,
                  decoration: const InputDecoration(
                    labelText: 'Full Address *',
                  ),
                  validator: (v) =>
                      InputValidators.requiredText(v, 'Full address', min: 5),
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      flex: 2,
                      child: TextFormField(
                        controller: _area,
                        keyboardType: TextInputType.number,
                        decoration: const InputDecoration(
                          labelText: 'Total Area *',
                        ),
                        validator: (v) => (double.tryParse(v ?? '') ?? 0) <= 0
                            ? 'Required'
                            : null,
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: DropdownButtonFormField<String>(
                        initialValue: _areaUnit,
                        decoration: const InputDecoration(labelText: 'Unit'),
                        items: AppConfig.areaUnits
                            .map(
                              (u) => DropdownMenuItem(value: u, child: Text(u)),
                            )
                            .toList(),
                        onChanged: (v) {
                          if (v != null) setState(() => _areaUnit = v);
                        },
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                TextFormField(
                  controller: _price,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(
                    labelText: 'Total Price (₹) *',
                  ),
                  validator: (v) =>
                      double.tryParse(v ?? '') == null ? 'Enter price' : null,
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: TextFormField(
                        controller: _bedrooms,
                        keyboardType: TextInputType.number,
                        decoration: const InputDecoration(
                          labelText: 'Bedrooms',
                        ),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: TextFormField(
                        controller: _bathrooms,
                        keyboardType: TextInputType.number,
                        decoration: const InputDecoration(
                          labelText: 'Bathrooms',
                        ),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: TextFormField(
                        controller: _facing,
                        decoration: const InputDecoration(labelText: 'Facing'),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                SwitchListTile.adaptive(
                  contentPadding: EdgeInsets.zero,
                  title: const Text('Price Negotiable'),
                  value: _negotiable,
                  onChanged: (v) => setState(() => _negotiable = v),
                ),
                TextFormField(
                  controller: _amenities,
                  decoration: const InputDecoration(
                    labelText: 'Amenities (comma-separated)',
                    hintText: '24x7 Security, Clubhouse, Solar Power',
                  ),
                ),
                const SizedBox(height: 10),
                TextFormField(
                  controller: _description,
                  maxLines: 4,
                  decoration: const InputDecoration(
                    labelText: 'Detailed Description (min 20 chars) *',
                  ),
                  validator: (v) =>
                      InputValidators.requiredText(v, 'Description', min: 20),
                ),
                const SizedBox(height: 14),
                OutlinedButton.icon(
                  onPressed: _uploadingMedia ? null : _pickImage,
                  icon: const Icon(Icons.add_photo_alternate_outlined),
                  label: Text(
                    _uploadingMedia
                        ? 'Uploading Image...'
                        : 'Attach Property Photo (${_uploadedMedia.length} attached)',
                  ),
                ),
                const SizedBox(height: 16),
                Row(
                  children: [
                    Expanded(
                      child: OutlinedButton(
                        onPressed: _saving
                            ? null
                            : () => _submit(submitForApproval: false),
                        child: const Text('Save Draft'),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: ElevatedButton(
                        onPressed: _saving
                            ? null
                            : () => _submit(submitForApproval: true),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.gold,
                          foregroundColor: AppColors.navyDeep,
                        ),
                        child: Text(
                          _saving ? 'Saving...' : 'Submit for Approval',
                        ),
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
}
