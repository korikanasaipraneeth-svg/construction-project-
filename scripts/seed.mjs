import fs from "node:fs";
import path from "node:path";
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

const PROJECTS_SEED = [
  {
    slug: "elysium",
    category: "Flats & Apartments",
    title: "The Grand Elysium Sky Mansions",
    tagline: "Ultra-luxury sky apartments with 270° panoramic city balconies and private elevator access.",
    location: "Highland Heights Corridor",
    units: "128 Luxury Residences",
    area: "3,800 – 5,400 Sq.Ft",
    floors: "G + 28 Floors",
    status: "RERA Registered · Phase 01",
    badge: "Sky Apartments",
    image_url: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80",
    blueprint: "Single-unit per wing layout with private high-speed elevator access, double-height cantilevered sky terrace, and dedicated staff quarters.",
    highlights: ["270° Panoramic Skyline Views", "Private Elevator Access", "Acoustic Triple-Glazed Glass"],
  },
  {
    slug: "sereno",
    category: "Villas",
    title: "Villa Sereno Forest Estates",
    tagline: "Custom biophilic independent villas nestled in 40 acres of preserved evergreen woods.",
    location: "Whispering Pines Enclave",
    units: "42 Private Villa Mansions",
    area: "4,600 – 7,200 Sq.Ft",
    floors: "G + 2 Floors + Solarium",
    status: "RERA Registered · In Progress",
    badge: "Luxury Villas",
    image_url: "https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=1200&q=80",
    blueprint: "Courtyard-centric layout wrapped around a private lily pond, double-height living pavilion, and subterranean 4-car private garage.",
    highlights: ["Private Subterranean 4-Car Garage", "Rooftop Heated Lap Pool", "Zero-Carbon Solar Integration"],
  },
  {
    slug: "veridian",
    category: "Gated Communities",
    title: "Veridian Lakefront Gated Sanctuary",
    tagline: "Master-planned residential enclave with 75% dedicated botanical gardens and sports club.",
    location: "Emerald Lakefront Boulevard",
    units: "240 Mastercrafted Residences",
    area: "2,200 – 4,100 Sq.Ft",
    floors: "G + 16 Floors across 4 Towers",
    status: "RERA Registered · Foundation Complete",
    badge: "Gated Community",
    image_url: "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=1200&q=80",
    blueprint: "Low-density twin-tower format overlooking a central 6-acre recreational park, olympic swimming pavilion, and grand multi-tier clubhouse.",
    highlights: ["6-Acre Central Botanical Park", "100% Pedestrian Vehicle-Free Ground Level", "EV Superchargers in Every Bay"],
  },
  {
    slug: "sovereign-plots",
    category: "Mansion Plots",
    title: "Sovereign Crest Estate Plots",
    tagline: "Custom architectural land parcels with underground cabling, wide boulevards, and clubhouse rights.",
    location: "Serenity Hills Reserve",
    units: "36 Exclusive Plot Parcels",
    area: "5,000 – 12,000 Sq.Ft Plots",
    floors: "Custom Architectural Freedom",
    status: "RERA Certified · Ready to Register",
    badge: "Mansion Plots",
    image_url: "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1200&q=80",
    blueprint: "Pre-demarcated luxury plot parcels with individual deep-bore aquifer lines, underground 11kV power grid, and strict luxury villa covenants.",
    highlights: ["100% Underground Utilities", "Wide 60-Ft Tree-Lined Avenues", "Immediate Registry & Khata Transfer"],
  },
  {
    slug: "heritage-houses",
    category: "Houses & Townhomes",
    title: "The Heritage Sovereign Townhomes",
    tagline: "Independent multi-level townhomes with private sun courtyards and dedicated rooftop terrace.",
    location: "Royal Oak Boulevard",
    units: "64 Independent Houses",
    area: "3,200 – 4,500 Sq.Ft",
    floors: "G + 3 Floors with Private Lift",
    status: "RERA Approved · Pre-Launch",
    badge: "Independent Houses",
    image_url: "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1200&q=80",
    blueprint: "Triplex townhome format with private internal pneumatic elevator, private landscaped rear garden, and rooftop BBQ solarium.",
    highlights: ["Private Internal Pneumatic Elevator", "Private Landscaped Backyard", "Zero Common Walls for 100% Privacy"],
  },
  {
    slug: "azure-flats",
    category: "Flats & Apartments",
    title: "Azure Coastline Penthouse Flats",
    tagline: "Waterfront luxury flats with double-height atriums, Italian stone, and uninterrupted marina horizons.",
    location: "Blue Horizon Marina",
    units: "84 Seafront Suites",
    area: "2,800 – 4,200 Sq.Ft",
    floors: "G + 24 Floors",
    status: "RERA Registered · Construction Phase 01",
    badge: "Waterfront Flats",
    image_url: "https://images.unsplash.com/photo-1567496898669-ee935f5f647a?auto=format&fit=crop&w=1200&q=80",
    blueprint: "Panoramic corner layouts with wrap-around balconies, bespoke marble island kitchens, and integrated smart home automation.",
    highlights: ["Floor-to-Ceiling Sea View Glazing", "Private Marina Berth Access", "Integrated Smart Climate Automation"],
  },
  {
    slug: "orchard-villas",
    category: "Villas",
    title: "The Orchard Pavilion Villas",
    tagline: "Mediterranean single-storey courtyard villas with private lap pools and organic fruit orchards.",
    location: "Olive Valley Meadows",
    units: "28 Signature Villas",
    area: "5,200 – 8,000 Sq.Ft",
    floors: "G + 1 with Sunken Courtyard",
    status: "RERA Approved · Under Development",
    badge: "Courtyard Villas",
    image_url: "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=80",
    blueprint: "U-shaped architectural floorplan surrounding an infinity swimming pool and central olive garden, with separate guest villa wing.",
    highlights: ["Private Heated Saltwater Lap Pool", "Separate 2-Bedroom Guest Villa", "50+ Mature Olive & Citrus Trees"],
  },
  {
    slug: "highland-plots",
    category: "Mansion Plots",
    title: "Highland Panorama Ridgeline Plots",
    tagline: "Elevated plateau plots overlooking rolling valleys and distant skyline for bespoke estate homes.",
    location: "Skyline Ridge Plateau",
    units: "48 Premium Land Parcels",
    area: "6,000 – 15,000 Sq.Ft Plots",
    floors: "G + 2 Villa Guidelines",
    status: "RERA Certified · Ready to Build",
    badge: "Hilltop Plots",
    image_url: "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1200&q=80",
    blueprint: "Natural tiered contour plots engineered with reinforced retaining terraces, perimeter security sensing, and golf course access.",
    highlights: ["Unobstructed 360° Valley Panorama", "Championship Golf Club Membership", "Custom Architectural Design Service"],
  },
  {
    slug: "meadowood-houses",
    category: "Houses & Townhomes",
    title: "Meadowood Garden Houses",
    tagline: "Scandinavian-inspired independent family houses with private pocket gardens and timber pergolas.",
    location: "Cedar Grove Enclave",
    units: "52 Detached Houses",
    area: "2,900 – 3,800 Sq.Ft",
    floors: "G + 2 Floors",
    status: "RERA Approved · Ready for Fitout",
    badge: "Detached Houses",
    image_url: "https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&w=1200&q=80",
    blueprint: "Open-concept Scandinavian layout with Nordic oak interiors, double-height dining volume, and screened outdoor patio.",
    highlights: ["Private Landscaped Pocket Garden", "Double-Height Great Room Volume", "Solar-Powered Energy Offset"],
  },
  {
    slug: "apex-hub",
    category: "Commercial Hubs",
    title: "The Apex Commercial Headquarters",
    tagline: "Platinum LEED-certified architectural tower offering Grade-A corporate office suites.",
    location: "Global Financial District",
    units: "Grade-A Executive Offices",
    area: "850,000 Sq.Ft Total Built-Up",
    floors: "G + 22 Floors",
    status: "RERA Registered · Structural Core Done",
    badge: "Commercial Tower",
    image_url: "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1200&q=80",
    blueprint: "Post-tensioned column-free floor plates with high-efficiency energy-saving HVAC and landscaped sky-breakout terraces.",
    highlights: ["LEED Platinum Certified Architecture", "Column-Free 25,000 Sq.Ft Floor Plates", "Rooftop Helipad & Executive Club"],
  },
  {
    slug: "aura-duplex",
    category: "Flats & Apartments",
    title: "L'Aura Solarium Duplex Penthouses",
    tagline: "Double-height sky duplexes featuring private cantilevered glass lap pools and sunset views.",
    location: "Celestial Sky Boulevard",
    units: "32 Signature Sky Duplexes",
    area: "4,500 – 6,800 Sq.Ft",
    floors: "Floors 32 to 44",
    status: "RERA Registered · Pre-Launch",
    badge: "Sky Duplex",
    image_url: "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1200&q=80",
    blueprint: "Duplex spatial plan with 22-foot glass walls, imported Calacatta marble staircases, and cantilevered infinity plunge pool.",
    highlights: ["Cantilevered Glass Plunge Pool", "22-Foot Double-Height Living Room", "Dedicated Concierge & Chauffeur Lounge"],
  },
  {
    slug: "casa-del-mar",
    category: "Villas",
    title: "Casa Del Mar Cliffside Mansions",
    tagline: "Monolithic travertine seaside estates with infinity waterfall terraces and private beach elevator.",
    location: "Marina Coastal Bluffs",
    units: "18 Sea-Cliff Mansions",
    area: "6,500 – 11,000 Sq.Ft",
    floors: "Cascading 3-Tier Cliffside",
    status: "RERA Approved · Structural Phase",
    badge: "Seaside Cliff Villa",
    image_url: "https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&w=1200&q=80",
    blueprint: "Cascading cliffside terraces engineered with marine-grade stainless steel and concrete pylons, glass funicular directly to private marina cove.",
    highlights: ["Direct Funicular to Private Beach Cove", "Triple-Tier Infinity Waterfall Pool", "Subterranean Wine Cellar & Tasting Room"],
  },
  {
    slug: "sanctuary-eco",
    category: "Gated Communities",
    title: "The Sanctuary Woodlands Eco-Enclave",
    tagline: "Net-zero energy gated community nestled within 80 acres of organic olive groves and equestrian trails.",
    location: "Redwood Valley Preserve",
    units: "110 Sustainable Residences",
    area: "3,500 – 5,800 Sq.Ft",
    floors: "Low-Rise G + 2 Architecture",
    status: "RERA Registered · Under Construction",
    badge: "Eco-Enclave",
    image_url: "https://images.unsplash.com/photo-1600585154526-990dced4db0d?auto=format&fit=crop&w=1200&q=80",
    blueprint: "Biophilic architectural village with geothermal heating, 100% rainwater harvesting micro-reservoirs, and community equestrian barn.",
    highlights: ["100% Geothermal & Solar Powered", "Championship Equestrian Riding Trails", "Organic Farm-to-Table Community Orchard"],
  },
  {
    slug: "kensington-manor",
    category: "Houses & Townhomes",
    title: "Kensington Royal Manor Townhomes",
    tagline: "English Regency inspired brick townhomes with private cobblestone mews and copper bay windows.",
    location: "Belgravia Crescent",
    units: "38 Heritage Townhomes",
    area: "3,800 – 5,200 Sq.Ft",
    floors: "G + 3 Floors + English Basement",
    status: "RERA Certified · Ready for Possession",
    badge: "Regency Townhouses",
    image_url: "https://images.unsplash.com/photo-1576941089067-2de3c901e126?auto=format&fit=crop&w=1200&q=80",
    blueprint: "Timeless brick facade with hand-carved limestone porticos, private rear carriage house garage, and English garden with antique gas lanterns.",
    highlights: ["Private Cobblestone Mews Access", "Hand-Carved Limestone Porticos", "English Basement with Home Theater & Gym"],
  },
  {
    slug: "oasis-dunes",
    category: "Mansion Plots",
    title: "Oasis Dunes Presidential Estate Plots",
    tagline: "Super-prime 1 to 2 acre estate parcels with perimeter date palms, deep artesian water, and helicopter pads.",
    location: "Palm Springs Oasis Belt",
    units: "20 Sovereign Estate Parcels",
    area: "1.0 – 2.5 Acres (43,560 – 108,900 Sq.Ft)",
    floors: "Unrestricted Bespoke Architecture",
    status: "RERA Certified · Ready for Registry",
    badge: "Presidential Plots",
    image_url: "https://images.unsplash.com/photo-1528728329032-2972f65dfb3f?auto=format&fit=crop&w=1200&q=80",
    blueprint: "Fully serviced mega-estate parcels with individual underground fiber optic rings, private water treatment plants, and private security checkpoints.",
    highlights: ["1.0 to 2.5 Acre Mega Parcels", "Private Helipad Authorization", "Custom Gated Compound Freedom"],
  },
  {
    slug: "lumina-tech",
    category: "Commercial Hubs",
    title: "The Lumina Innovation Tech Atrium",
    tagline: "Iconic diagrid glass commercial landmark featuring biophilic indoor waterfalls and AI-controlled energy.",
    location: "Silicon Horizon Corridor",
    units: "Next-Gen Enterprise Headquarters",
    area: "1,200,000 Sq.Ft Total Built-Up",
    floors: "G + 30 Floors",
    status: "RERA Registered · Glass Facade Phase",
    badge: "Innovation Center",
    image_url: "https://images.unsplash.com/photo-1554469384-e58fac16e23a?auto=format&fit=crop&w=1200&q=80",
    blueprint: "Aerodynamic diamond diagrid exoskeleton with 6-story indoor vertical rainforest atrium, autonomous drone delivery landing deck, and auditorium.",
    highlights: ["6-Story Biophilic Rainforest Atrium", "Smart AI Climate & Light Optimization", "Autonomous Drone Delivery Sky-Port"],
  },
];

const MASTERPLAN_BUILDINGS = [
  {
    id: "lumina",
    name: "Tower A · The Lumina",
    role_label: "Ultra-Luxury High-Rise Residences",
    floors: "G + 28 Floors",
    units: "56 Exclusive Suites (2 per floor)",
    area: "210,000 Sq.Ft Built-Up",
    status: "RERA Certified · Phase 01",
    green_rating: "IGBC Platinum Pre-Certified",
    coords: [-12, 14, -8],
    camera_pos: [14, 26, 22],
  },
  {
    id: "apex",
    name: "Tower B · The Apex",
    role_label: "Signature Sky Mansions & Duplexes",
    floors: "G + 24 Floors",
    units: "48 Duplex Mansions",
    area: "185,000 Sq.Ft Built-Up",
    status: "RERA Certified · Foundation Laid",
    green_rating: "IGBC Platinum Pre-Certified",
    coords: [14, 12, -6],
    camera_pos: [32, 22, 18],
  },
  {
    id: "horizon",
    name: "Tower C · The Horizon",
    role_label: "Panoramic Balcony Residences",
    floors: "G + 20 Floors",
    units: "40 Panorama Suites",
    area: "150,000 Sq.Ft Built-Up",
    status: "RERA Certified · Under Development",
    green_rating: "IGBC Gold Pre-Certified",
    coords: [-4, 10, 16],
    camera_pos: [16, 20, 36],
  },
  {
    id: "clubhouse",
    name: "Club Elysium Pavilion",
    role_label: "Central Wellness, Spa & Infinity Pool",
    floors: "G + 2 Levels",
    units: "Private Residents Club",
    area: "35,000 Sq.Ft Amenity Zone",
    status: "Structure Completed",
    green_rating: "Net-Zero Carbon Pavilion",
    coords: [16, 2, 12],
    camera_pos: [28, 12, 26],
  },
];

async function seed() {
  const client = new Client({
    host: process.env.PGHOST || "localhost",
    port: Number(process.env.PGPORT || "5432"),
    database: process.env.PGDATABASE || "anuradha_construction",
    user: process.env.PG_MIGRATION_USER || process.env.PG_ADMIN_USER || "postgres",
    password: process.env.PG_MIGRATION_PASSWORD ?? undefined,
    connectionTimeoutMillis: 5000,
    ssl: process.env.PGSSLMODE === "require" ? { rejectUnauthorized: true } : false,
  });

  await client.connect();
  try {
    await client.query("BEGIN");

    for (let i = 0; i < PROJECTS_SEED.length; i++) {
      const p = PROJECTS_SEED[i];
      await client.query(
        `INSERT INTO projects (
          slug, category, title, tagline, location, units, area, floors, status, badge,
          image_url, blueprint, highlights, is_featured, display_order
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb,TRUE,$14)
        ON CONFLICT (slug) DO UPDATE SET
          category = EXCLUDED.category,
          title = EXCLUDED.title,
          tagline = EXCLUDED.tagline,
          location = EXCLUDED.location,
          units = EXCLUDED.units,
          area = EXCLUDED.area,
          floors = EXCLUDED.floors,
          status = EXCLUDED.status,
          badge = EXCLUDED.badge,
          image_url = EXCLUDED.image_url,
          blueprint = EXCLUDED.blueprint,
          highlights = EXCLUDED.highlights,
          display_order = EXCLUDED.display_order`,
        [
          p.slug,
          p.category,
          p.title,
          p.tagline,
          p.location,
          p.units,
          p.area,
          p.floors,
          p.status,
          p.badge,
          p.image_url,
          p.blueprint,
          JSON.stringify(p.highlights),
          i + 1,
        ]
      );
    }

    for (let i = 0; i < MASTERPLAN_BUILDINGS.length; i++) {
      const b = MASTERPLAN_BUILDINGS[i];
      await client.query(
        `INSERT INTO masterplan_buildings (
          id, name, role_label, floors, units, area, status, green_rating, coords, camera_pos, display_order
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10::jsonb,$11)
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name,
          role_label = EXCLUDED.role_label,
          floors = EXCLUDED.floors,
          units = EXCLUDED.units,
          area = EXCLUDED.area,
          status = EXCLUDED.status,
          green_rating = EXCLUDED.green_rating,
          coords = EXCLUDED.coords,
          camera_pos = EXCLUDED.camera_pos,
          display_order = EXCLUDED.display_order`,
        [
          b.id,
          b.name,
          b.role_label,
          b.floors,
          b.units,
          b.area,
          b.status,
          b.green_rating,
          JSON.stringify(b.coords),
          JSON.stringify(b.camera_pos),
          i + 1,
        ]
      );
    }

    await client.query("COMMIT");
    console.log(`Seeded ${PROJECTS_SEED.length} projects and ${MASTERPLAN_BUILDINGS.length} masterplan buildings.`);
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    await client.end();
  }
}

seed().catch((err) => {
  console.error("Seed failed:", err.message);
  process.exit(1);
});
