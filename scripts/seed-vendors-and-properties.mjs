import fs from "node:fs";
import path from "node:path";
import argon2 from "argon2";
import pg from "pg";

const { Client } = pg;

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim();
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadEnvLocal();

const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 65536,
  timeCost: 3,
  parallelism: 1,
  raw: false,
};

const LOHITH_EMAIL = "lohithbudidha@gmail.com";
const LOHITH_PASSWORD = process.env.LOHITH_VENDOR_PASSWORD || "Lohith@Vendor2026!";
const TEDDY_EMAIL = "mrteddy11012007@gmail.com";

const LOHITH_PROPERTIES = [
  // 4 Plots
  {
    property_code: "PRP-2026-LB01",
    slug: "budidha-sovereign-corner-plot-neopolis-kokapet",
    title: "Budidha Sovereign Corner Plot — Neopolis Phase II",
    category: "Open Plots",
    listing_purpose: "SALE",
    property_type: "Open Residential Plot",
    country: "India",
    state: "Telangana",
    district: "Rangareddy",
    city: "Hyderabad",
    locality: "Kokapet Neopolis",
    pincode: "500075",
    full_address: "Plot No. 14, Sovereign Boulevard, Neopolis Layout Phase II, Kokapet, Hyderabad, Telangana 500075",
    latitude: 17.3984,
    longitude: 78.3292,
    total_area: 450,
    area_unit: "Sq.Yds",
    plot_dimensions: "60 x 67.5 Ft",
    facing: "East",
    bedrooms: null,
    bathrooms: null,
    floors: "G + 3 Villa Permissible",
    construction_status: "Ready for Registration",
    specifications: {
      approvalAuthority: "HMDA & TS-RERA Approved",
      roadWidth: "60 Ft Blacktop Boulevard",
      boundaryWall: "Pre-cast Concrete Compound",
      undergroundUtilities: true,
    },
    total_price: 48600000,
    price_per_sqft: 12000,
    negotiable: true,
    maintenance_charges: 4500,
    amenities: [
      "Underground Cabling",
      "60 Ft Blacktop Road",
      "24/7 Gated Security",
      "Rainwater Harvesting",
      "Landscaped Parks",
      "Avenue Plantation",
    ],
    description:
      "Prime HMDA-approved East-facing corner residential plot in the prestigious Neopolis Kokapet corridor. Features 100% underground power, fiber ducting, municipal water connection, and immediate spot registration with clear link documents.",
    highlights: [
      "HMDA Final Layout Approved with Clear Title",
      "Dual 60-Ft & 40-Ft Corner Road Frontage",
      "2 Minutes from Outer Ring Road Exit 1",
    ],
    nearby_facilities: [
      "Financial District Gachibowli (8 mins)",
      "Rockwell International School (5 mins)",
      "Continental Hospital (10 mins)",
    ],
    is_featured: true,
    media: [
      {
        media_type: "IMAGE",
        url: "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1200&q=80",
        caption: "Neopolis Phase II Corner Plot Aerial Landscape",
        is_primary: true,
      },
      {
        media_type: "IMAGE",
        url: "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1200&q=80",
        caption: "Green Avenue & Boulevard Frontage",
        is_primary: false,
      },
    ],
  },
  {
    property_code: "PRP-2026-LB02",
    slug: "budidha-airport-corridor-venture-plot-bhogapuram",
    title: "Budidha Airport Corridor Venture Plot — Bhogapuram",
    category: "Open Plots",
    listing_purpose: "SALE",
    property_type: "Gated Venture Plot",
    country: "India",
    state: "Andhra Pradesh",
    district: "Vizianagaram",
    city: "Vizianagaram",
    locality: "Bhogapuram Airport Corridor",
    pincode: "535216",
    full_address: "Plot No. 28, Greenfield Aero Vista, NH-16 Airport Corridor, Bhogapuram, Vizianagaram, Andhra Pradesh 535216",
    latitude: 18.0276,
    longitude: 83.4898,
    total_area: 300,
    area_unit: "Sq.Yds",
    plot_dimensions: "45 x 60 Ft",
    facing: "North",
    bedrooms: null,
    bathrooms: null,
    floors: "G + 2 Floors Permissible",
    construction_status: "Ready for Registration",
    specifications: {
      approvalAuthority: "VMRDA & AP-RERA Registered",
      roadWidth: "40 Ft CC Road",
      waterSupply: "Overhead Water Tank & Individual Tap",
      clearTitle: "100% Vaastu Compliant",
    },
    total_price: 8400000,
    price_per_sqft: 3111.11,
    negotiable: true,
    maintenance_charges: 1800,
    amenities: [
      "24/7 Gated Security",
      "Blacktop Road Access",
      "Underground Drainage",
      "Landscaped Parks",
      "Solar Street Lighting",
    ],
    description:
      "VMRDA-approved North-facing residential venture plot situated just 4 km from the upcoming Bhogapuram International Airport. Ideal for high-appreciation investment or custom coastal villa construction with complete civic infrastructure.",
    highlights: [
      "4 Km from Bhogapuram International Airport",
      "VMRDA & AP-RERA Certified Layout",
      "Immediate Spot Registration Available",
    ],
    nearby_facilities: [
      "NH-16 6-Lane Highway (3 mins)",
      "Bhogapuram International Airport (6 mins)",
      "Vizianagaram Town (20 mins)",
    ],
    is_featured: false,
    media: [
      {
        media_type: "IMAGE",
        url: "https://images.unsplash.com/photo-1528728329032-2972f65dfb3f?auto=format&fit=crop&w=1200&q=80",
        caption: "Bhogapuram Airport Corridor Developed Plot",
        is_primary: true,
      },
      {
        media_type: "IMAGE",
        url: "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1200&q=80",
        caption: "Tree-Lined Venture Internal Roads",
        is_primary: false,
      },
    ],
  },
  {
    property_code: "PRP-2026-LB03",
    slug: "budidha-jubilee-ridge-residential-land-parcel",
    title: "Budidha Jubilee Ridge Residential Land Parcel",
    category: "Residential Lands",
    listing_purpose: "SALE",
    property_type: "Prime Residential Land",
    country: "India",
    state: "Telangana",
    district: "Hyderabad",
    city: "Hyderabad",
    locality: "Jubilee Hills Road No 45",
    pincode: "500033",
    full_address: "Parcel No. 7B, Road No. 45 Extension, Jubilee Hills, Hyderabad, Telangana 500033",
    latitude: 17.4319,
    longitude: 78.4071,
    total_area: 6000,
    area_unit: "Sq.Ft",
    plot_dimensions: "75 x 80 Ft",
    facing: "North-East",
    bedrooms: null,
    bathrooms: null,
    floors: "Stilt + 4 Permissible",
    construction_status: "Immediate Possession",
    specifications: {
      approvalAuthority: "GHMC LRS Cleared",
      zone: "R1 Prime Residential Zone",
      elevation: "Elevated Granite Ridge",
      waterConnection: "HMWSSB Dedicated Line",
    },
    total_price: 96000000,
    price_per_sqft: 16000,
    negotiable: false,
    maintenance_charges: 0,
    amenities: [
      "3-Phase Electricity",
      "24/7 Water Supply",
      "Blacktop Road Access",
      "Underground Cabling",
    ],
    description:
      "Rare North-East facing residential land parcel in the heart of Jubilee Hills Road No. 45 enclave. Surrounded by embassy-grade luxury residences and designer mansions, offering unobstructed elevation and spotless legal title.",
    highlights: [
      "Prestigious Jubilee Hills Address",
      "Auspicious North-East Corner Orientation",
      "Clear 40-Year Link Document Title",
    ],
    nearby_facilities: [
      "KBR National Park (5 mins)",
      "Apollo Health City (6 mins)",
      "Jubilee Hills Checkpost Metro (7 mins)",
    ],
    is_featured: true,
    media: [
      {
        media_type: "IMAGE",
        url: "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1200&q=80",
        caption: "Elevated Jubilee Ridge Residential Land",
        is_primary: true,
      },
      {
        media_type: "IMAGE",
        url: "https://images.unsplash.com/photo-1528728329032-2972f65dfb3f?auto=format&fit=crop&w=1200&q=80",
        caption: "Wide Paved Approach Road",
        is_primary: false,
      },
    ],
  },
  {
    property_code: "PRP-2026-LB04",
    slug: "budidha-rushikonda-sea-breeze-villa-plot",
    title: "Budidha Rushikonda Sea-Breeze Villa Plot",
    category: "Open Plots",
    listing_purpose: "SALE",
    property_type: "Coastal Residential Plot",
    country: "India",
    state: "Andhra Pradesh",
    district: "Visakhapatnam",
    city: "Visakhapatnam",
    locality: "Rushikonda IT Park Hill",
    pincode: "530045",
    full_address: "Plot No. 9, Horizon Breeze Enclave, IT Park Hill Road, Rushikonda, Visakhapatnam, Andhra Pradesh 530045",
    latitude: 17.7817,
    longitude: 83.3851,
    total_area: 400,
    area_unit: "Sq.Yds",
    plot_dimensions: "50 x 72 Ft",
    facing: "East",
    bedrooms: null,
    bathrooms: null,
    floors: "G + 2 Floors Permissible",
    construction_status: "Ready to Build",
    specifications: {
      approvalAuthority: "GVMC & VMRDA Approved",
      soilType: "Hard Red Laterite Strata",
      view: "Bay of Bengal Sea Breeze Corridor",
      compoundWall: "Granite Stone Perimeter",
    },
    total_price: 22000000,
    price_per_sqft: 6111.11,
    negotiable: true,
    maintenance_charges: 2500,
    amenities: [
      "24/7 Gated Security",
      "Clubhouse & Pool",
      "Underground Cabling",
      "Rainwater Harvesting",
      "Blacktop Road Access",
    ],
    description:
      "Elevated East-facing villa plot overlooking the Rushikonda IT SEZ hill and coastal skyline. Ready for immediate custom villa construction with completed avenue plantation, clubhouse membership, and 24/7 security.",
    highlights: [
      "5 Minutes to Rushikonda Blue Flag Beach",
      "GVMC Water & 3-Phase Underground Grid",
      "Gated Villa Community with Clubhouse",
    ],
    nearby_facilities: [
      "Rushikonda IT Park SEZ (2 mins)",
      "GITAM University (5 mins)",
      "Beach Road Corridor (4 mins)",
    ],
    is_featured: false,
    media: [
      {
        media_type: "IMAGE",
        url: "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1200&q=80",
        caption: "Rushikonda Hilltop Villa Plot",
        is_primary: true,
      },
      {
        media_type: "IMAGE",
        url: "https://images.unsplash.com/photo-1528728329032-2972f65dfb3f?auto=format&fit=crop&w=1200&q=80",
        caption: "Gated Community Streetscape",
        is_primary: false,
      },
    ],
  },
  // 4 Buildings
  {
    property_code: "PRP-2026-LB05",
    slug: "budidha-aurelia-grand-residential-tower",
    title: "Budidha Aurelia Grand Residential Tower",
    category: "Apartments",
    listing_purpose: "SALE",
    property_type: "High-Rise Apartment Building",
    country: "India",
    state: "Telangana",
    district: "Rangareddy",
    city: "Hyderabad",
    locality: "Madhapur HITEC City",
    pincode: "500081",
    full_address: "Tower B, Budidha Aurelia Residences, Cyber Towers Main Road, Madhapur, Hyderabad, Telangana 500081",
    latitude: 17.4483,
    longitude: 78.3915,
    total_area: 3450,
    area_unit: "Sq.Ft",
    plot_dimensions: "Corner Sky Wing",
    facing: "East",
    bedrooms: 4,
    bathrooms: 4,
    floors: "G + 18 Floors",
    construction_status: "Ready to Move",
    specifications: {
      buildingStructure: "Shear-Wall Seismic Zone II RCC Building",
      elevators: "3 High-Speed Mitsubishi Passenger + Service Lifts",
      parking: "3 Covered Basement Bays with EV Charging",
      flooring: "Italian Botticino Marble",
    },
    total_price: 44850000,
    price_per_sqft: 13000,
    negotiable: true,
    maintenance_charges: 11500,
    amenities: [
      "Clubhouse & Pool",
      "24/7 Gated Security",
      "Covered Parking",
      "Power Backup",
      "24/7 Water Supply",
      "Rainwater Harvesting",
    ],
    description:
      "Landmark G+18 luxury residential apartment building in HITEC City offering expansive 4 BHK corner residences with private foyer, wrap-around deck balconies, smart home automation, and a 35,000 Sq.Ft sky clubhouse.",
    highlights: [
      "Occupancy Certificate (OC) Received",
      "Private Elevator Foyer & Staff Room",
      "Rooftop Infinity Pool & Sky Lounge",
    ],
    nearby_facilities: [
      "HITEC City Metro Station (3 mins)",
      "Medicover Hospital (4 mins)",
      "Inorbit Mall Cyberabad (6 mins)",
    ],
    is_featured: true,
    media: [
      {
        media_type: "IMAGE",
        url: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80",
        caption: "Budidha Aurelia Residential Building Exterior",
        is_primary: true,
      },
      {
        media_type: "IMAGE",
        url: "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=1200&q=80",
        caption: "High-Rise Architectural Facade",
        is_primary: false,
      },
    ],
  },
  {
    property_code: "PRP-2026-LB06",
    slug: "budidha-crest-commercial-atrium-building",
    title: "Budidha Crest Commercial Atrium Building",
    category: "Commercial Properties",
    listing_purpose: "SALE",
    property_type: "Grade-A Commercial Building",
    country: "India",
    state: "Telangana",
    district: "Rangareddy",
    city: "Hyderabad",
    locality: "Gachibowli Financial District",
    pincode: "500032",
    full_address: "Plot 19, Nanakramguda IT Corridor, Financial District, Gachibowli, Hyderabad, Telangana 500032",
    latitude: 17.4196,
    longitude: 78.3428,
    total_area: 14500,
    area_unit: "Sq.Ft",
    plot_dimensions: "95 x 150 Ft Footprint",
    facing: "North",
    bedrooms: 0,
    bathrooms: 10,
    floors: "G + 7 Floors",
    construction_status: "Ready to Move",
    specifications: {
      buildingGrade: "IGBC Platinum Grade-A Corporate Building",
      facade: "Double-Glazed Low-E Acoustic Curtain Wall",
      dgBackup: "100% 1000 kVA Dual DG Backup",
      fireSafety: "NFPA & TS Fire NOC Certified",
    },
    total_price: 188500000,
    price_per_sqft: 13000,
    negotiable: true,
    maintenance_charges: 42000,
    amenities: [
      "Power Backup",
      "Covered Parking",
      "24/7 Gated Security",
      "3-Phase Electricity",
      "24/7 Water Supply",
      "Underground Cabling",
    ],
    description:
      "Standalone G+7 Grade-A corporate commercial building in Hyderabad's Financial District featuring column-free floor plates, double-height glass lobby atrium, dual passenger elevators, and 3-level basement parking for 45+ cars.",
    highlights: [
      "Standalone Corporate HQ Building Ownership",
      "Double-Height Glass Atrium Reception",
      "100% Power Backup & Chiller HVAC Ready",
    ],
    nearby_facilities: [
      "WaveRock SEZ (3 mins)",
      "ORR Nanakramguda Junction (4 mins)",
      "Sheraton Hyderabad Hotel (5 mins)",
    ],
    is_featured: true,
    media: [
      {
        media_type: "IMAGE",
        url: "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1200&q=80",
        caption: "Budidha Crest Glass Commercial Building",
        is_primary: true,
      },
      {
        media_type: "IMAGE",
        url: "https://images.unsplash.com/photo-1554469384-e58fac16e23a?auto=format&fit=crop&w=1200&q=80",
        caption: "Grade-A Corporate Tower Elevation",
        is_primary: false,
      },
    ],
  },
  {
    property_code: "PRP-2026-LB07",
    slug: "budidha-emerald-skyline-apartment-block",
    title: "Budidha Emerald Skyline Apartment Block",
    category: "Flats",
    listing_purpose: "SALE",
    property_type: "Boutique Residential Building",
    country: "India",
    state: "Andhra Pradesh",
    district: "Visakhapatnam",
    city: "Visakhapatnam",
    locality: "MVP Colony Sector 6",
    pincode: "530017",
    full_address: "Door No. 4-52-18, Sector 6 Main Avenue, MVP Colony, Visakhapatnam, Andhra Pradesh 530017",
    latitude: 17.7413,
    longitude: 83.3346,
    total_area: 2420,
    area_unit: "Sq.Ft",
    plot_dimensions: "Full-Floor Wing",
    facing: "East",
    bedrooms: 3,
    bathrooms: 3,
    floors: "G + 8 Floors",
    construction_status: "Under Construction",
    specifications: {
      buildingType: "Boutique 16-Unit Residential Building (2 Flats/Floor)",
      masonry: "AAC Thermal Blocks with Waterproofing",
      windows: "UPVC Sound-Insulated Sliders",
      handover: "Q3 2027",
    },
    total_price: 19360000,
    price_per_sqft: 8000,
    negotiable: true,
    maintenance_charges: 4200,
    amenities: [
      "Covered Parking",
      "Power Backup",
      "24/7 Water Supply",
      "24/7 Gated Security",
      "Rainwater Harvesting",
    ],
    description:
      "Boutique G+8 residential building in MVP Colony featuring only two spacious 3 BHK flats per floor with zero shared walls, cross-ventilated sit-out balconies, solar water heating, and automated basement car parking.",
    highlights: [
      "Low-Density 2 Flats Per Floor Building",
      "GVMC & AP-RERA Approved Construction",
      "Zero Common Walls for Maximum Privacy",
    ],
    nearby_facilities: [
      "RK Beach & Kailasagiri (8 mins)",
      "MVP Rythu Bazaar & Central Park (3 mins)",
      "Apollo Hospital Health City (7 mins)",
    ],
    is_featured: false,
    media: [
      {
        media_type: "IMAGE",
        url: "https://images.unsplash.com/photo-1567496898669-ee935f5f647a?auto=format&fit=crop&w=1200&q=80",
        caption: "Emerald Skyline Boutique Apartment Building",
        is_primary: true,
      },
      {
        media_type: "IMAGE",
        url: "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1200&q=80",
        caption: "Contemporary Interior Living Volume",
        is_primary: false,
      },
    ],
  },
  {
    property_code: "PRP-2026-LB08",
    slug: "budidha-corporate-hub-mixed-use-building",
    title: "Budidha Corporate Hub Mixed-Use Building",
    category: "Commercial Properties",
    listing_purpose: "SALE",
    property_type: "Commercial Office & Retail Building",
    country: "India",
    state: "Andhra Pradesh",
    district: "NTR",
    city: "Vijayawada",
    locality: "Benz Circle MG Road",
    pincode: "520010",
    full_address: "40-1-88, MG Road Commercial Enclave, Near Benz Circle, Vijayawada, Andhra Pradesh 520010",
    latitude: 16.4997,
    longitude: 80.6561,
    total_area: 9800,
    area_unit: "Sq.Ft",
    plot_dimensions: "70 x 140 Ft Corner Building",
    facing: "West",
    bedrooms: 0,
    bathrooms: 8,
    floors: "G + 5 Floors",
    construction_status: "Ready to Move",
    specifications: {
      groundFloor: "Double-Height Luxury Retail Showroom",
      upperFloors: "4 Executive Office Floors + Rooftop Cafeteria",
      liftCapacity: "13-Passenger Kone Elevator",
      powerLoad: "150 kVA Dedicated Transformer",
    },
    total_price: 107800000,
    price_per_sqft: 11000,
    negotiable: true,
    maintenance_charges: 25000,
    amenities: [
      "3-Phase Electricity",
      "Power Backup",
      "Covered Parking",
      "24/7 Gated Security",
      "24/7 Water Supply",
    ],
    description:
      "High-visibility G+5 commercial retail and corporate office building right off MG Road near Benz Circle, Vijayawada. Features a 16-ft showroom ground floor, glass facade upper office levels, dedicated transformer, and basement valet parking.",
    highlights: [
      "Prime MG Road Commercial Frontage",
      "Immediate Rental Yield Potential",
      "Dedicated 150 kVA Transformer & Elevator",
    ],
    nearby_facilities: [
      "Benz Circle Flyover Junction (2 mins)",
      "PVP Square Mall (4 mins)",
      "Vijayawada Railway Station (12 mins)",
    ],
    is_featured: false,
    media: [
      {
        media_type: "IMAGE",
        url: "https://images.unsplash.com/photo-1554469384-e58fac16e23a?auto=format&fit=crop&w=1200&q=80",
        caption: "Budidha Corporate Hub Mixed-Use Building",
        is_primary: true,
      },
      {
        media_type: "IMAGE",
        url: "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1200&q=80",
        caption: "Glass Curtain Wall Commercial Elevation",
        is_primary: false,
      },
    ],
  },
];

const TEDDY_PROPERTIES = [
  // 4 Villas
  {
    property_code: "PRP-2026-TD01",
    slug: "anuradha-sereno-courtyard-luxury-villa",
    title: "Anuradha Sereno Courtyard Luxury Villa",
    category: "Villas",
    listing_purpose: "SALE",
    property_type: "Independent Triplex Villa",
    country: "India",
    state: "Andhra Pradesh",
    district: "Visakhapatnam",
    city: "Visakhapatnam",
    locality: "Madhurawada PM Palem",
    pincode: "530041",
    full_address: "Villa No. 12, Sereno Forest Enclave, PM Palem Main Road, Madhurawada, Visakhapatnam, Andhra Pradesh 530041",
    latitude: 17.8012,
    longitude: 83.3564,
    total_area: 4850,
    area_unit: "Sq.Ft",
    plot_dimensions: "50 x 80 Ft Plot",
    facing: "East",
    bedrooms: 4,
    bathrooms: 5,
    floors: "G + 2 Floors",
    construction_status: "Ready to Move",
    specifications: {
      villaArchitecture: "Courtyard-Centric Biophilic Design",
      privateLift: "4-Stop Pneumatic Glass Home Elevator",
      plungePool: "Heated Courtyard Lap Pool",
      solarCapacity: "10 kW Rooftop On-Grid Solar",
    },
    total_price: 52500000,
    price_per_sqft: 10824.74,
    negotiable: true,
    maintenance_charges: 8500,
    amenities: [
      "Clubhouse & Pool",
      "24/7 Gated Security",
      "Covered Parking",
      "Power Backup",
      "Rainwater Harvesting",
      "Landscaped Parks",
    ],
    description:
      "Signature East-facing 4 BHK courtyard luxury villa in Madhurawada featuring a double-height teakwood atrium, private plunge pool, internal home elevator, Italian marble flooring, and private landscaped deck.",
    highlights: [
      "Private Courtyard Plunge Pool & Home Lift",
      "10 kW Rooftop Solar & Rainwater Harvesting",
      "Gated 42-Villa Luxury Sanctuary",
    ],
    nearby_facilities: [
      "ACA-VDCA Cricket Stadium (4 mins)",
      "Rushikonda Beach (10 mins)",
      "Visakhapatnam IT SEZ (8 mins)",
    ],
    is_featured: true,
    media: [
      {
        media_type: "IMAGE",
        url: "https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=1200&q=80",
        caption: "Anuradha Sereno Courtyard Villa Poolside View",
        is_primary: true,
      },
      {
        media_type: "IMAGE",
        url: "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=80",
        caption: "Contemporary Villa Facade & Lawn",
        is_primary: false,
      },
    ],
  },
  {
    property_code: "PRP-2026-TD02",
    slug: "anuradha-forest-ridge-pool-villa",
    title: "Anuradha Forest Ridge Pool Villa",
    category: "Villas",
    listing_purpose: "SALE",
    property_type: "Biophilic Pool Villa",
    country: "India",
    state: "Andhra Pradesh",
    district: "Visakhapatnam",
    city: "Visakhapatnam",
    locality: "Rushikonda IT Park Hill",
    pincode: "530045",
    full_address: "Villa No. 4, Orchard Pavilion Ridge, Hill No. 2 Road, Rushikonda, Visakhapatnam, Andhra Pradesh 530045",
    latitude: 17.7864,
    longitude: 83.3812,
    total_area: 5600,
    area_unit: "Sq.Ft",
    plot_dimensions: "60 x 90 Ft Plot",
    facing: "North-East",
    bedrooms: 5,
    bathrooms: 6,
    floors: "G + 1 Floor + Solarium",
    construction_status: "Ready to Move",
    specifications: {
      villaArchitecture: "Mediterranean Pavilion with Infinity Pool",
      homeTheater: "Acoustic 8-Seater Screening Lounge",
      garage: "3-Car Covered Pavilion Garage",
      automation: "KNX Full-Home Lighting & Climate Control",
    },
    total_price: 68000000,
    price_per_sqft: 12142.86,
    negotiable: true,
    maintenance_charges: 10000,
    amenities: [
      "Clubhouse & Pool",
      "24/7 Gated Security",
      "Covered Parking",
      "Power Backup",
      "Underground Cabling",
      "24/7 Water Supply",
    ],
    description:
      "Ultra-spacious 5 BHK biophilic pool villa atop Rushikonda ridge with panoramic hill and sea breezes, private saltwater infinity pool, rooftop stargazing solarium, and separate 1-bedroom guest suite.",
    highlights: [
      "5 BHK with Separate Guest Pavilion",
      "Private Saltwater Infinity Pool & Solarium",
      "KNX Smart Home Automation Included",
    ],
    nearby_facilities: [
      "Rushikonda Beach (5 mins)",
      "GITAM Medical Campus (6 mins)",
      "MVP Colony (14 mins)",
    ],
    is_featured: true,
    media: [
      {
        media_type: "IMAGE",
        url: "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=80",
        caption: "Anuradha Forest Ridge Pool Villa",
        is_primary: true,
      },
      {
        media_type: "IMAGE",
        url: "https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&w=1200&q=80",
        caption: "Evening Architectural Villa Lighting",
        is_primary: false,
      },
    ],
  },
  {
    property_code: "PRP-2026-TD03",
    slug: "anuradha-amaravati-sovereign-manor-villa",
    title: "Anuradha Amaravati Sovereign Manor Villa",
    category: "Villas",
    listing_purpose: "SALE",
    property_type: "Gated Community Villa",
    country: "India",
    state: "Andhra Pradesh",
    district: "Guntur",
    city: "Guntur",
    locality: "Amaravati Seed Capital",
    pincode: "522020",
    full_address: "Villa 21, Sovereign Manor Enclave, Seed Capital Avenue, Amaravati, Guntur, Andhra Pradesh 522020",
    latitude: 16.5131,
    longitude: 80.5165,
    total_area: 4100,
    area_unit: "Sq.Ft",
    plot_dimensions: "45 x 75 Ft Plot",
    facing: "East",
    bedrooms: 4,
    bathrooms: 4,
    floors: "G + 2 Floors",
    construction_status: "Under Construction",
    specifications: {
      structure: "AP-RERA Certified Gated Villa Township",
      courtyard: "Sunken Outdoor Dining Pergola",
      parking: "2 Covered EV-Ready Bays",
      handover: "December 2027",
    },
    total_price: 38500000,
    price_per_sqft: 9390.24,
    negotiable: true,
    maintenance_charges: 6500,
    amenities: [
      "Clubhouse & Pool",
      "24/7 Gated Security",
      "Landscaped Parks",
      "Rainwater Harvesting",
      "Underground Cabling",
    ],
    description:
      "Modern 4 BHK triplex gated-community villa in Amaravati's Seed Capital corridor featuring double-height living spaces, cantilevered glass balconies, private rear garden, and exclusive access to a 25,000 Sq.Ft resident clubhouse.",
    highlights: [
      "Located in Amaravati Seed Capital Zone",
      "AP-RERA Approved Villa Township",
      "Private Rear Lawn & Rooftop Pergola",
    ],
    nearby_facilities: [
      "Amaravati Secretariat Complex (8 mins)",
      "SRM & VIT-AP University Belt (12 mins)",
      "Vijayawada Benz Circle (22 mins)",
    ],
    is_featured: false,
    media: [
      {
        media_type: "IMAGE",
        url: "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1200&q=80",
        caption: "Amaravati Sovereign Manor Villa",
        is_primary: true,
      },
      {
        media_type: "IMAGE",
        url: "https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=1200&q=80",
        caption: "Private Pool & Courtyard Elevation",
        is_primary: false,
      },
    ],
  },
  {
    property_code: "PRP-2026-TD04",
    slug: "anuradha-jubilee-pavilion-estate-villa",
    title: "Anuradha Jubilee Pavilion Estate Villa",
    category: "Villas",
    listing_purpose: "SALE",
    property_type: "Ultra-Luxury Signature Villa",
    country: "India",
    state: "Telangana",
    district: "Hyderabad",
    city: "Hyderabad",
    locality: "Banjara Hills Road No 12",
    pincode: "500034",
    full_address: "House No. 8-2-293, Sovereign Pavilion Lane, Road No. 12, Banjara Hills, Hyderabad, Telangana 500034",
    latitude: 17.4126,
    longitude: 78.4398,
    total_area: 6400,
    area_unit: "Sq.Ft",
    plot_dimensions: "65 x 95 Ft Plot",
    facing: "North",
    bedrooms: 5,
    bathrooms: 6,
    floors: "G + 2 Floors + Terrace",
    construction_status: "Ready to Move",
    specifications: {
      facade: "Travertine Stone & Teak Louvers",
      elevator: "Schindler 6-Passenger Private Lift",
      wellness: "Private Basement Gym & Sauna",
      security: "Biometric Perimeter & Video Door Suite",
    },
    total_price: 115000000,
    price_per_sqft: 17968.75,
    negotiable: false,
    maintenance_charges: 14000,
    amenities: [
      "Clubhouse & Pool",
      "Covered Parking",
      "Power Backup",
      "24/7 Gated Security",
      "24/7 Water Supply",
    ],
    description:
      "Bespoke 5 BHK signature estate villa off Banjara Hills Road No. 12 crafted in travertine marble and Burma teak. Includes a private elevator, temperature-controlled cellar, landscaped rooftop terrace lounge, and 4-car stilt garage.",
    highlights: [
      "Prestigious Banjara Hills Road No. 12 Address",
      "Private Elevator, Gym & Wellness Sauna",
      "Imported Travertine & Burma Teak Finishes",
    ],
    nearby_facilities: [
      "KBR National Park (4 mins)",
      "Care Hospitals Banjara Hills (5 mins)",
      "GVK One Mall (8 mins)",
    ],
    is_featured: true,
    media: [
      {
        media_type: "IMAGE",
        url: "https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&w=1200&q=80",
        caption: "Anuradha Jubilee Pavilion Estate Villa",
        is_primary: true,
      },
      {
        media_type: "IMAGE",
        url: "https://images.unsplash.com/photo-1600585154526-990dced4db0d?auto=format&fit=crop&w=1200&q=80",
        caption: "Landscaped Estate Lawn & Glass Pavilion",
        is_primary: false,
      },
    ],
  },
  // 4 Plots
  {
    property_code: "PRP-2026-TD05",
    slug: "anuradha-rajam-heritage-avenue-plot",
    title: "Anuradha Rajam Heritage Avenue Plot",
    category: "Open Plots",
    listing_purpose: "SALE",
    property_type: "VUDA Approved Residential Plot",
    country: "India",
    state: "Andhra Pradesh",
    district: "Vizianagaram",
    city: "Rajam",
    locality: "GMR Nagar Main Avenue",
    pincode: "532127",
    full_address: "Plot No. 18, Anuradha Heritage Avenue, GMR Nagar Extension, Rajam, Andhra Pradesh 532127",
    latitude: 18.4446,
    longitude: 83.6612,
    total_area: 350,
    area_unit: "Sq.Yds",
    plot_dimensions: "45 x 70 Ft",
    facing: "East",
    bedrooms: null,
    bathrooms: null,
    floors: "G + 2 Floors Permissible",
    construction_status: "Ready for Registration",
    specifications: {
      approvalAuthority: "DTCP & AP-RERA Approved Layout",
      roadWidth: "40 Ft Concrete Road",
      drainage: "Closed Storm Water Drains",
      waterTable: "Abundant Sweet Groundwater",
    },
    total_price: 5600000,
    price_per_sqft: 1777.78,
    negotiable: true,
    maintenance_charges: 1000,
    amenities: [
      "Blacktop Road Access",
      "3-Phase Electricity",
      "24/7 Water Supply",
      "Landscaped Parks",
      "Rainwater Harvesting",
    ],
    description:
      "Well-developed East-facing residential plot in Rajam's premier GMR Nagar residential belt. Surrounded by established homes, 40-ft wide avenue roads, avenue plantation, and immediate panchayat/municipal building permission.",
    highlights: [
      "Prime Rajam Residential Growth Corridor",
      "100% Clear Title & Immediate Registration",
      "40-Ft Wide Paved Road & Electricity Pole",
    ],
    nearby_facilities: [
      "GMR Institute of Technology (4 mins)",
      "Rajam RTC Complex (5 mins)",
      "Care & GMR Varalakshmi Hospital (6 mins)",
    ],
    is_featured: false,
    media: [
      {
        media_type: "IMAGE",
        url: "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1200&q=80",
        caption: "Rajam Heritage Avenue Residential Plot",
        is_primary: true,
      },
      {
        media_type: "IMAGE",
        url: "https://images.unsplash.com/photo-1528728329032-2972f65dfb3f?auto=format&fit=crop&w=1200&q=80",
        caption: "Green Corridor & Clear Demarcation",
        is_primary: false,
      },
    ],
  },
  {
    property_code: "PRP-2026-TD06",
    slug: "anuradha-kommadi-enclave-residential-plot",
    title: "Anuradha Kommadi Enclave Residential Plot",
    category: "Open Plots",
    listing_purpose: "SALE",
    property_type: "Gated Community Villa Plot",
    country: "India",
    state: "Andhra Pradesh",
    district: "Visakhapatnam",
    city: "Visakhapatnam",
    locality: "Madhurawada Kommadi",
    pincode: "530048",
    full_address: "Plot No. 33, Anuradha Crest Enclave, Kommadi Junction Road, Madhurawada, Visakhapatnam, Andhra Pradesh 530048",
    latitude: 17.8194,
    longitude: 83.3422,
    total_area: 400,
    area_unit: "Sq.Yds",
    plot_dimensions: "50 x 72 Ft",
    facing: "North-East",
    bedrooms: null,
    bathrooms: null,
    floors: "G + 3 Floors Permissible",
    construction_status: "Ready to Build",
    specifications: {
      approvalAuthority: "VMRDA & GVMC Zone",
      roadWidth: "40 Ft Blacktop Road",
      utilities: "Underground Electrical & Optical Fiber",
      compound: "Gated Stone Perimeter Wall",
    },
    total_price: 18000000,
    price_per_sqft: 5000,
    negotiable: true,
    maintenance_charges: 2200,
    amenities: [
      "24/7 Gated Security",
      "Underground Cabling",
      "Blacktop Road Access",
      "Clubhouse & Pool",
      "Landscaped Parks",
    ],
    description:
      "North-East corner gated community villa plot in Kommadi, Madhurawada just 600 meters from NH-16. Surrounded by occupied luxury villas with clubhouse access, avenue trees, and underground utilities.",
    highlights: [
      "600 Meters from NH-16 Kommadi Junction",
      "North-East Corner Plot with Twin Roads",
      "Ready-to-Build Gated Villa Community",
    ],
    nearby_facilities: [
      "NH-16 Kommadi Junction (2 mins)",
      "Gayatri Vidya Parishad College (5 mins)",
      "D-Mart Madhurawada (4 mins)",
    ],
    is_featured: false,
    media: [
      {
        media_type: "IMAGE",
        url: "https://images.unsplash.com/photo-1528728329032-2972f65dfb3f?auto=format&fit=crop&w=1200&q=80",
        caption: "Kommadi Enclave Villa Plot",
        is_primary: true,
      },
      {
        media_type: "IMAGE",
        url: "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1200&q=80",
        caption: "Scenic Horizon & Developed Infrastructure",
        is_primary: false,
      },
    ],
  },
  {
    property_code: "PRP-2026-TD07",
    slug: "anuradha-bhogapuram-aero-city-venture-plot",
    title: "Anuradha Bhogapuram Aero City Venture Plot",
    category: "Residential Ventures",
    listing_purpose: "SALE",
    property_type: "Highway Facing Venture Plot",
    country: "India",
    state: "Andhra Pradesh",
    district: "Vizianagaram",
    city: "Vizianagaram",
    locality: "Bhogapuram Airport Corridor",
    pincode: "535216",
    full_address: "Plot No. 51, Anuradha Aero City Venture, NH-16 Main Corridor, Bhogapuram, Andhra Pradesh 535216",
    latitude: 18.0342,
    longitude: 83.4951,
    total_area: 500,
    area_unit: "Sq.Yds",
    plot_dimensions: "60 x 75 Ft",
    facing: "North",
    bedrooms: null,
    bathrooms: null,
    floors: "G + 3 Permissible",
    construction_status: "Ready for Registration",
    specifications: {
      approvalAuthority: "VMRDA & AP-RERA Final LP No.",
      roadWidth: "60 Ft Main Spine Road",
      security: "24/7 CCTV Entrance Arch",
      parkArea: "3 Acres Dedicated Central Park",
    },
    total_price: 13500000,
    price_per_sqft: 3000,
    negotiable: true,
    maintenance_charges: 2000,
    amenities: [
      "24/7 Gated Security",
      "Landscaped Parks",
      "Blacktop Road Access",
      "Rainwater Harvesting",
      "3-Phase Electricity",
    ],
    description:
      "Large 500 Sq.Yd North-facing venture plot along the Bhogapuram Aero City highway growth belt. Master-planned 35-acre gated venture featuring 60-ft blacktop roads, entrance plaza, children's park, and clear RERA documentation.",
    highlights: [
      "500 Sq.Yd Large Estate-Size Venture Plot",
      "Directly on Bhogapuram Airport Growth Axis",
      "60-Ft Blacktop Spine Road & Central Park",
    ],
    nearby_facilities: [
      "Bhogapuram Airport Terminal Zone (5 mins)",
      "Miracle Software Park (8 mins)",
      "Tagarapuvalasa Junction (10 mins)",
    ],
    is_featured: false,
    media: [
      {
        media_type: "IMAGE",
        url: "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1200&q=80",
        caption: "Bhogapuram Aero City Venture Layout",
        is_primary: true,
      },
      {
        media_type: "IMAGE",
        url: "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1200&q=80",
        caption: "Wide Avenue Plot Frontage",
        is_primary: false,
      },
    ],
  },
  {
    property_code: "PRP-2026-TD08",
    slug: "anuradha-kompally-greenlands-estate-plot",
    title: "Anuradha Kompally Greenlands Estate Plot",
    category: "Residential Lands",
    listing_purpose: "SALE",
    property_type: "Mansion Estate Plot",
    country: "India",
    state: "Telangana",
    district: "Medchal-Malkajgiri",
    city: "Hyderabad",
    locality: "Kompally NH 44 Corridor",
    pincode: "500100",
    full_address: "Plot No. 8, Greenlands Sovereign Estates, NH-44 Enclave, Kompally, Hyderabad, Telangana 500100",
    latitude: 17.5425,
    longitude: 78.4877,
    total_area: 600,
    area_unit: "Sq.Yds",
    plot_dimensions: "60 x 90 Ft",
    facing: "East",
    bedrooms: null,
    bathrooms: null,
    floors: "G + 3 Mansion Permissible",
    construction_status: "Ready for Registration",
    specifications: {
      approvalAuthority: "HMDA Final Approved",
      roadWidth: "60 Ft Tree-Lined Avenue",
      utilities: "Underground Power, Gas & Fiber",
      clubhouse: "Lifetime Residents Club Membership",
    },
    total_price: 33000000,
    price_per_sqft: 6111.11,
    negotiable: true,
    maintenance_charges: 3500,
    amenities: [
      "Clubhouse & Pool",
      "Underground Cabling",
      "24/7 Gated Security",
      "Landscaped Parks",
      "Rainwater Harvesting",
      "Blacktop Road Access",
    ],
    description:
      "Expansive 600 Sq.Yd East-facing mansion estate plot in Kompally's Greenlands enclave along NH-44. Designed for bespoke luxury residences with 60-ft tree-lined avenues, underground utilities, and immediate clubhouse privileges.",
    highlights: [
      "HMDA Final Approved 600 Sq.Yd Mansion Plot",
      "5 Minutes from ORR Medchal Exit 6",
      "Lifetime Clubhouse & Wellness Access",
    ],
    nearby_facilities: [
      "ORR Exit 6 Medchal (5 mins)",
      "DRS International School (4 mins)",
      "Cineplanet & Kompally High Street (6 mins)",
    ],
    is_featured: true,
    media: [
      {
        media_type: "IMAGE",
        url: "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1200&q=80",
        caption: "Kompally Greenlands Mansion Estate Plot",
        is_primary: true,
      },
      {
        media_type: "IMAGE",
        url: "https://images.unsplash.com/photo-1528728329032-2972f65dfb3f?auto=format&fit=crop&w=1200&q=80",
        caption: "Tree-Lined Avenue & Gated Perimeter",
        is_primary: false,
      },
    ],
  },
];

async function upsertVendorProperties(client, vendorId, adminId, properties) {
  const results = [];
  for (const prop of properties) {
    const existing = await client.query(
      `SELECT id FROM properties WHERE property_code = $1 LIMIT 1`,
      [prop.property_code]
    );

    let propertyId;
    if (existing.rowCount > 0) {
      propertyId = existing.rows[0].id;
      await client.query(
        `UPDATE properties
         SET vendor_id = $2,
             title = $3,
             slug = $4,
             category = $5,
             listing_purpose = $6,
             property_type = $7,
             country = $8,
             state = $9,
             district = $10,
             city = $11,
             locality = $12,
             pincode = $13,
             full_address = $14,
             latitude = $15,
             longitude = $16,
             total_area = $17,
             area_unit = $18,
             plot_dimensions = $19,
             facing = $20,
             bedrooms = $21,
             bathrooms = $22,
             floors = $23,
             construction_status = $24,
             specifications = $25::jsonb,
             total_price = $26,
             price_per_sqft = $27,
             negotiable = $28,
             maintenance_charges = $29,
             amenities = $30::jsonb,
             description = $31,
             highlights = $32::jsonb,
             nearby_facilities = $33::jsonb,
             status = 'PUBLISHED',
             is_featured = $34,
             approved_by = $35,
             approved_at = COALESCE(approved_at, NOW()),
             published_at = COALESCE(published_at, NOW()),
             deleted_at = NULL
         WHERE id = $1`,
        [
          propertyId,
          vendorId,
          prop.title,
          prop.slug,
          prop.category,
          prop.listing_purpose,
          prop.property_type,
          prop.country,
          prop.state,
          prop.district,
          prop.city,
          prop.locality,
          prop.pincode,
          prop.full_address,
          prop.latitude,
          prop.longitude,
          prop.total_area,
          prop.area_unit,
          prop.plot_dimensions,
          prop.facing,
          prop.bedrooms,
          prop.bathrooms,
          prop.floors,
          prop.construction_status,
          JSON.stringify(prop.specifications),
          prop.total_price,
          prop.price_per_sqft,
          prop.negotiable,
          prop.maintenance_charges,
          JSON.stringify(prop.amenities),
          prop.description,
          JSON.stringify(prop.highlights),
          JSON.stringify(prop.nearby_facilities),
          prop.is_featured,
          adminId,
        ]
      );
    } else {
      const ins = await client.query(
        `INSERT INTO properties (
           vendor_id, property_code, title, slug, category, listing_purpose, property_type,
           country, state, district, city, locality, pincode, full_address, latitude, longitude,
           total_area, area_unit, plot_dimensions, facing, bedrooms, bathrooms, floors, construction_status,
           specifications, total_price, price_per_sqft, negotiable, maintenance_charges,
           amenities, description, highlights, nearby_facilities,
           status, is_featured, approved_by, approved_at, published_at
         ) VALUES (
           $1,$2,$3,$4,$5,$6,$7,
           $8,$9,$10,$11,$12,$13,$14,$15,$16,
           $17,$18,$19,$20,$21,$22,$23,$24,
           $25::jsonb,$26,$27,$28,$29,
           $30::jsonb,$31,$32::jsonb,$33::jsonb,
           'PUBLISHED',$34,$35,NOW(),NOW()
         )
         RETURNING id`,
        [
          vendorId,
          prop.property_code,
          prop.title,
          prop.slug,
          prop.category,
          prop.listing_purpose,
          prop.property_type,
          prop.country,
          prop.state,
          prop.district,
          prop.city,
          prop.locality,
          prop.pincode,
          prop.full_address,
          prop.latitude,
          prop.longitude,
          prop.total_area,
          prop.area_unit,
          prop.plot_dimensions,
          prop.facing,
          prop.bedrooms,
          prop.bathrooms,
          prop.floors,
          prop.construction_status,
          JSON.stringify(prop.specifications),
          prop.total_price,
          prop.price_per_sqft,
          prop.negotiable,
          prop.maintenance_charges,
          JSON.stringify(prop.amenities),
          prop.description,
          JSON.stringify(prop.highlights),
          JSON.stringify(prop.nearby_facilities),
          prop.is_featured,
          adminId,
        ]
      );
      propertyId = ins.rows[0].id;

      await client.query(
        `INSERT INTO property_approval_history (
           property_id, previous_status, new_status, action, reason, actor_user_id
         ) VALUES
           ($1, NULL, 'PENDING_APPROVAL', 'SUBMITTED_FOR_APPROVAL', 'Submitted for marketplace verification and listing.', $2),
           ($1, 'PENDING_APPROVAL', 'PUBLISHED', 'APPROVE_AND_PUBLISH', 'Verified RERA/layout documentation and published to marketplace.', $3)`,
        [propertyId, vendorId, adminId]
      );
    }

    // Ensure media exists cleanly
    await client.query(`DELETE FROM property_media WHERE property_id = $1`, [propertyId]);
    for (let i = 0; i < prop.media.length; i++) {
      const m = prop.media[i];
      await client.query(
        `INSERT INTO property_media (property_id, media_type, url, caption, is_primary, display_order)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [propertyId, m.media_type, m.url, m.caption, m.is_primary, i]
      );
    }

    results.push({
      id: propertyId,
      code: prop.property_code,
      title: prop.title,
      category: prop.category,
      property_type: prop.property_type,
      city: prop.city,
      total_price: prop.total_price,
    });
  }
  return results;
}

async function main() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  await client.connect();

  try {
    await client.query("BEGIN");

    const roleRes = await client.query(`SELECT id FROM roles WHERE name = 'vendor' LIMIT 1`);
    if (roleRes.rowCount === 0) throw new Error("Vendor role not found in roles table.");
    const vendorRoleId = roleRes.rows[0].id;

    const adminRes = await client.query(
      `SELECT u.id FROM users u JOIN roles r ON r.id = u.role_id WHERE r.name = 'admin' ORDER BY u.created_at ASC LIMIT 1`
    );
    const adminId = adminRes.rows[0]?.id || null;

    // 1. Upsert Lohith Budidha vendor account
    const existingLohith = await client.query(
      `SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1`,
      [LOHITH_EMAIL]
    );

    const passwordHash = await argon2.hash(LOHITH_PASSWORD, ARGON2_OPTIONS);
    let lohithId;

    if (existingLohith.rowCount > 0) {
      lohithId = existingLohith.rows[0].id;
      await client.query(
        `UPDATE users
         SET password_hash = $2,
             account_type = 'vendor',
             role_id = $3,
             full_name = 'Lohith Budidha',
             phone = '+91 98480 12345',
             address = 'Level 6, Aurelia Towers, Madhapur HITEC City',
             city = 'Hyderabad',
             state = 'Telangana',
             pincode = '500081',
             email_verified = TRUE,
             is_active = TRUE,
             mfa_enabled = FALSE,
             mfa_method = 'none',
             failed_login_attempts = 0,
             locked_until = NULL
         WHERE id = $1`,
        [lohithId, passwordHash, vendorRoleId]
      );
    } else {
      const insUser = await client.query(
        `INSERT INTO users (
           email, password_hash, account_type, role_id, full_name, phone,
           address, city, state, pincode,
           email_verified, is_active, mfa_enabled, mfa_method
         ) VALUES (
           $1, $2, 'vendor', $3, 'Lohith Budidha', '+91 98480 12345',
           'Level 6, Aurelia Towers, Madhapur HITEC City', 'Hyderabad', 'Telangana', '500081',
           TRUE, TRUE, FALSE, 'none'
         )
         RETURNING id`,
        [LOHITH_EMAIL, passwordHash, vendorRoleId]
      );
      lohithId = insUser.rows[0].id;
    }

    const lohithMedCode = `MED-${lohithId.replace(/-/g, "").slice(0, 8).toUpperCase()}`;

    await client.query(
      `INSERT INTO vendor_profiles (
         user_id, company_name, authorized_signatory, gstin, cin_msme, rera_registration,
         vendor_type, business_address, vendor_category, annual_turnover,
         compliance_status, approval_status, identity_verified, consent_safety_code,
         approved_by, approved_at,
         mediator_code, bio, experience_years, specializations,
         profile_visibility, connection_visibility, contact_privacy
       ) VALUES (
         $1, 'Budidha Estates & Developers Pvt Ltd', 'Lohith Budidha', '36AABCB4821K1Z8',
         'U45200TG2021PTC154820', 'P02400005812',
         'Property Developer / Builder',
         'Level 6, Aurelia Towers, Madhapur HITEC City, Hyderabad, Telangana 500081',
         'Residential Properties & Villas', '₹25 Cr - ₹100 Cr',
         'approved', 'APPROVED', TRUE, TRUE,
         $2, NOW(),
         $3,
         'RERA-registered developer and land promoter specializing in HMDA/VMRDA open plots, luxury residential towers, and Grade-A commercial buildings across Hyderabad, Visakhapatnam, and Vijayawada.',
         8,
         '["Open Plots", "Residential Lands", "Apartments", "Commercial Properties"]'::jsonb,
         'PUBLIC_MEDIATORS', 'PUBLIC', 'CONNECTIONS_ONLY'
       )
       ON CONFLICT (user_id) DO UPDATE SET
         company_name = EXCLUDED.company_name,
         authorized_signatory = EXCLUDED.authorized_signatory,
         rera_registration = EXCLUDED.rera_registration,
         vendor_type = EXCLUDED.vendor_type,
         business_address = EXCLUDED.business_address,
         vendor_category = EXCLUDED.vendor_category,
         annual_turnover = EXCLUDED.annual_turnover,
         compliance_status = 'approved',
         approval_status = 'APPROVED',
         identity_verified = TRUE,
         consent_safety_code = TRUE,
         approved_by = COALESCE(vendor_profiles.approved_by, EXCLUDED.approved_by),
         approved_at = COALESCE(vendor_profiles.approved_at, NOW()),
         mediator_code = COALESCE(vendor_profiles.mediator_code, EXCLUDED.mediator_code),
         bio = EXCLUDED.bio,
         experience_years = EXCLUDED.experience_years,
         specializations = EXCLUDED.specializations,
         profile_visibility = EXCLUDED.profile_visibility,
         connection_visibility = EXCLUDED.connection_visibility`,
      [lohithId, adminId, lohithMedCode]
    );

    const lohithHistoryCount = await client.query(
      `SELECT COUNT(*)::int AS cnt FROM vendor_approval_history WHERE vendor_user_id = $1`,
      [lohithId]
    );
    if (lohithHistoryCount.rows[0].cnt === 0) {
      await client.query(
        `INSERT INTO vendor_approval_history (
           vendor_user_id, previous_status, new_status, action, reason, actor_user_id
         ) VALUES
           ($1, NULL, 'PENDING', 'REGISTERED', 'Vendor application submitted.', NULL),
           ($1, 'PENDING', 'APPROVED', 'APPROVE', 'Verified GSTIN, RERA credentials, and developer compliance profile.', $2)`,
        [lohithId, adminId]
      );

      await client.query(
        `INSERT INTO notifications (user_id, title, message, type, link_url)
         VALUES ($1, 'Vendor Account Approved!', 'Welcome Lohith Budidha! Budidha Estates & Developers Pvt Ltd is approved with 4 plots and 4 buildings published on the marketplace.', 'vendor', '/dashboard/vendor/properties')`,
        [lohithId]
      );
    }

    // Link Lohith working locations
    const lohithLocs = await client.query(
      `SELECT id, area FROM locations
       WHERE (city = 'Hyderabad' AND area IN ('Madhapur', 'Kokapet', 'Gachibowli', 'Jubilee Hills'))
          OR (city = 'Visakhapatnam' AND area IN ('Rushikonda', 'MVP Colony'))
          OR (city = 'Vizianagaram' AND area = 'Bhogapuram')
          OR (city = 'Vijayawada' AND area = 'Benz Circle')`
    );
    for (const loc of lohithLocs.rows) {
      await client.query(
        `INSERT INTO mediator_working_locations (vendor_user_id, location_id, is_primary)
         VALUES ($1, $2, $3)
         ON CONFLICT (vendor_user_id, location_id) DO NOTHING`,
        [lohithId, loc.id, loc.area === "Madhapur"]
      );
    }

    // 2. Locate mrteddy11012007@gmail.com vendor account
    const teddyRes = await client.query(
      `SELECT u.id, vp.approval_status
       FROM users u
       JOIN vendor_profiles vp ON vp.user_id = u.id
       WHERE LOWER(u.email) = $1
       LIMIT 1`,
      [TEDDY_EMAIL]
    );
    if (teddyRes.rowCount === 0) {
      throw new Error(`Vendor account ${TEDDY_EMAIL} not found.`);
    }
    const teddyId = teddyRes.rows[0].id;

    // Enrich mrteddy11012007@gmail.com mediator profile metadata gently if empty
    await client.query(
      `UPDATE vendor_profiles
       SET approval_status = 'APPROVED',
           compliance_status = 'approved',
           identity_verified = TRUE,
           rera_registration = CASE WHEN COALESCE(rera_registration, '') = '' THEN 'P03280004109' ELSE rera_registration END,
           bio = COALESCE(bio, 'Trusted developer and real estate partner offering RERA-approved luxury villas, courtyard estates, and residential plots across Visakhapatnam, Vizianagaram, Amaravati, and Hyderabad.'),
           experience_years = CASE WHEN experience_years = 0 THEN 10 ELSE experience_years END,
           specializations = CASE WHEN jsonb_array_length(specializations) = 0 THEN '["Villas", "Open Plots", "Residential Lands", "Residential Ventures"]'::jsonb ELSE specializations END,
           profile_visibility = 'PUBLIC_MEDIATORS'
       WHERE user_id = $1`,
      [teddyId]
    );

    const teddyLocs = await client.query(
      `SELECT id, area FROM locations
       WHERE (city = 'Visakhapatnam' AND area IN ('Madhurawada', 'Rushikonda'))
          OR (city = 'Vizianagaram' AND area IN ('Bhogapuram', 'Vizianagaram Town'))
          OR (city = 'Guntur' AND area = 'Amaravati')
          OR (city = 'Hyderabad' AND area IN ('Banjara Hills', 'Kompally'))`
    );
    for (const loc of teddyLocs.rows) {
      await client.query(
        `INSERT INTO mediator_working_locations (vendor_user_id, location_id, is_primary)
         VALUES ($1, $2, $3)
         ON CONFLICT (vendor_user_id, location_id) DO NOTHING`,
        [teddyId, loc.id, loc.area === "Madhurawada"]
      );
    }

    // 3. Upsert properties for both vendors
    const lohithResults = await upsertVendorProperties(client, lohithId, adminId, LOHITH_PROPERTIES);
    const teddyResults = await upsertVendorProperties(client, teddyId, adminId, TEDDY_PROPERTIES);

    await client.query(
      `INSERT INTO security_audit_logs (
         event_type, severity, actor_user_id, actor_email, target_resource, target_id, status, metadata
       ) VALUES ($1, 'info', $2, $3, 'vendor_profiles', $4, 'success', $5::jsonb)`,
      [
        "vendor_and_properties_seeded",
        adminId,
        LOHITH_EMAIL,
        lohithId,
        JSON.stringify({
          lohithPropertiesCount: lohithResults.length,
          teddyPropertiesCount: teddyResults.length,
        }),
      ]
    );

    await client.query("COMMIT");

    console.log("SUCCESS:");
    console.log("Lohith Vendor ID:", lohithId);
    console.log("Lohith Properties:", lohithResults.length);
    for (const r of lohithResults) {
      console.log(`  - [${r.code}] ${r.title} (${r.category} / ${r.property_type}) - ${r.city}`);
    }
    console.log("Teddy Vendor ID:", teddyId);
    console.log("Teddy Properties:", teddyResults.length);
    for (const r of teddyResults) {
      console.log(`  - [${r.code}] ${r.title} (${r.category} / ${r.property_type}) - ${r.city}`);
    }
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("Failed:", err);
  process.exit(1);
});
