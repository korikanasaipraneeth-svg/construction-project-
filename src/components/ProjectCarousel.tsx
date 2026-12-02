"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import TiltCard from "./TiltCard";
import { fetchPublicProjectsCached } from "@/lib/client-api";
import {
  ChevronLeft,
  ChevronRight,
  MapPin,
  X,
  Building,
  CheckCircle,
  Eye,
  Compass,
  Sparkles,
  Maximize2,
  Layers,
  Trees,
  Home as HomeIcon,
  Landmark,
} from "lucide-react";

export interface Project {
  id: string;
  category:
    | "Villas"
    | "Flats & Apartments"
    | "Houses & Townhomes"
    | "Mansion Plots"
    | "Gated Communities"
    | "Commercial Hubs";
  title: string;
  tagline: string;
  location: string;
  units: string;
  area: string;
  floors: string;
  status: string;
  badge: string;
  image: string;
  blueprint: string;
  highlights: string[];
}

// ── 16 DIVERSE REAL ESTATE MASTER PROJECTS ACROSS ALL PROPERTY CATEGORIES ──
const PROJECTS: Project[] = [
  {
    id: "elysium",
    category: "Flats & Apartments",
    title: "The Grand Elysium Sky Mansions",
    tagline: "Ultra-luxury sky apartments with 270° panoramic city balconies and private elevator access.",
    location: "Highland Heights Corridor",
    units: "128 Luxury Residences",
    area: "3,800 – 5,400 Sq.Ft",
    floors: "G + 28 Floors",
    status: "RERA Registered · Phase 01",
    badge: "Sky Apartments",
    image: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80",
    blueprint: "Single-unit per wing layout with private high-speed elevator access, double-height cantilevered sky terrace, and dedicated staff quarters.",
    highlights: ["270° Panoramic Skyline Views", "Private Elevator Access", "Acoustic Triple-Glazed Glass"],
  },
  {
    id: "sereno",
    category: "Villas",
    title: "Villa Sereno Forest Estates",
    tagline: "Custom biophilic independent villas nestled in 40 acres of preserved evergreen woods.",
    location: "Whispering Pines Enclave",
    units: "42 Private Villa Mansions",
    area: "4,600 – 7,200 Sq.Ft",
    floors: "G + 2 Floors + Solarium",
    status: "RERA Registered · In Progress",
    badge: "Luxury Villas",
    image: "https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=1200&q=80",
    blueprint: "Courtyard-centric layout wrapped around a private lily pond, double-height living pavilion, and subterranean 4-car private garage.",
    highlights: ["Private Subterranean 4-Car Garage", "Rooftop Heated Lap Pool", "Zero-Carbon Solar Integration"],
  },
  {
    id: "veridian",
    category: "Gated Communities",
    title: "Veridian Lakefront Gated Sanctuary",
    tagline: "Master-planned residential enclave with 75% dedicated botanical gardens and sports club.",
    location: "Emerald Lakefront Boulevard",
    units: "240 Mastercrafted Residences",
    area: "2,200 – 4,100 Sq.Ft",
    floors: "G + 16 Floors across 4 Towers",
    status: "RERA Registered · Foundation Complete",
    badge: "Gated Community",
    image: "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=1200&q=80",
    blueprint: "Low-density twin-tower format overlooking a central 6-acre recreational park, olympic swimming pavilion, and grand multi-tier clubhouse.",
    highlights: ["6-Acre Central Botanical Park", "100% Pedestrian Vehicle-Free Ground Level", "EV Superchargers in Every Bay"],
  },
  {
    id: "sovereign-plots",
    category: "Mansion Plots",
    title: "Sovereign Crest Estate Plots",
    tagline: "Custom architectural land parcels with underground cabling, wide boulevards, and clubhouse rights.",
    location: "Serenity Hills Reserve",
    units: "36 Exclusive Plot Parcels",
    area: "5,000 – 12,000 Sq.Ft Plots",
    floors: "Custom Architectural Freedom",
    status: "RERA Certified · Ready to Register",
    badge: "Mansion Plots",
    image: "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1200&q=80",
    blueprint: "Pre-demarcated luxury plot parcels with individual deep-bore aquifer lines, underground 11kV power grid, and strict luxury villa covenants.",
    highlights: ["100% Underground Utilities", "Wide 60-Ft Tree-Lined Avenues", "Immediate Registry & Khata Transfer"],
  },
  {
    id: "heritage-houses",
    category: "Houses & Townhomes",
    title: "The Heritage Sovereign Townhomes",
    tagline: "Independent multi-level townhomes with private sun courtyards and dedicated rooftop terrace.",
    location: "Royal Oak Boulevard",
    units: "64 Independent Houses",
    area: "3,200 – 4,500 Sq.Ft",
    floors: "G + 3 Floors with Private Lift",
    status: "RERA Approved · Pre-Launch",
    badge: "Independent Houses",
    image: "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1200&q=80",
    blueprint: "Triplex townhome format with private internal pneumatic elevator, private landscaped rear garden, and rooftop BBQ solarium.",
    highlights: ["Private Internal Pneumatic Elevator", "Private Landscaped Backyard", "Zero Common Walls for 100% Privacy"],
  },
  {
    id: "azure-flats",
    category: "Flats & Apartments",
    title: "Azure Coastline Penthouse Flats",
    tagline: "Waterfront luxury flats with double-height atriums, Italian stone, and uninterrupted marina horizons.",
    location: "Blue Horizon Marina",
    units: "84 Seafront Suites",
    area: "2,800 – 4,200 Sq.Ft",
    floors: "G + 24 Floors",
    status: "RERA Registered · Construction Phase 01",
    badge: "Waterfront Flats",
    image: "https://images.unsplash.com/photo-1567496898669-ee935f5f647a?auto=format&fit=crop&w=1200&q=80",
    blueprint: "Panoramic corner layouts with wrap-around balconies, bespoke marble island kitchens, and integrated smart home automation.",
    highlights: ["Floor-to-Ceiling Sea View Glazing", "Private Marina Berth Access", "Integrated Smart Climate Automation"],
  },
  {
    id: "orchard-villas",
    category: "Villas",
    title: "The Orchard Pavilion Villas",
    tagline: "Mediterranean single-storey courtyard villas with private lap pools and organic fruit orchards.",
    location: "Olive Valley Meadows",
    units: "28 Signature Villas",
    area: "5,200 – 8,000 Sq.Ft",
    floors: "G + 1 with Sunken Courtyard",
    status: "RERA Approved · Under Development",
    badge: "Courtyard Villas",
    image: "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=80",
    blueprint: "U-shaped architectural floorplan surrounding an infinity swimming pool and central olive garden, with separate guest villa wing.",
    highlights: ["Private Heated Saltwater Lap Pool", "Separate 2-Bedroom Guest Villa", "50+ Mature Olive & Citrus Trees"],
  },
  {
    id: "highland-plots",
    category: "Mansion Plots",
    title: "Highland Panorama Ridgeline Plots",
    tagline: "Elevated plateau plots overlooking rolling valleys and distant skyline for bespoke estate homes.",
    location: "Skyline Ridge Plateau",
    units: "48 Premium Land Parcels",
    area: "6,000 – 15,000 Sq.Ft Plots",
    floors: "G + 2 Villa Guidelines",
    status: "RERA Certified · Ready to Build",
    badge: "Hilltop Plots",
    image: "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1200&q=80",
    blueprint: "Natural tiered contour plots engineered with reinforced retaining terraces, perimeter security sensing, and golf course access.",
    highlights: ["Unobstructed 360° Valley Panorama", "Championship Golf Club Membership", "Custom Architectural Design Service"],
  },
  {
    id: "meadowood-houses",
    category: "Houses & Townhomes",
    title: "Meadowood Garden Houses",
    tagline: "Scandinavian-inspired independent family houses with private pocket gardens and timber pergolas.",
    location: "Cedar Grove Enclave",
    units: "52 Detached Houses",
    area: "2,900 – 3,800 Sq.Ft",
    floors: "G + 2 Floors",
    status: "RERA Approved · Ready for Fitout",
    badge: "Detached Houses",
    image: "https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&w=1200&q=80",
    blueprint: "Open-concept Scandinavian layout with Nordic oak interiors, double-height dining volume, and screened outdoor patio.",
    highlights: ["Private Landscaped Pocket Garden", "Double-Height Great Room Volume", "Solar-Powered Energy Offset"],
  },
  {
    id: "apex-hub",
    category: "Commercial Hubs",
    title: "The Apex Commercial Headquarters",
    tagline: "Platinum LEED-certified architectural tower offering Grade-A corporate office suites.",
    location: "Global Financial District",
    units: "Grade-A Executive Offices",
    area: "850,000 Sq.Ft Total Built-Up",
    floors: "G + 22 Floors",
    status: "RERA Registered · Structural Core Done",
    badge: "Commercial Tower",
    image: "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1200&q=80",
    blueprint: "Post-tensioned column-free floor plates with high-efficiency energy-saving HVAC and landscaped sky-breakout terraces.",
    highlights: ["LEED Platinum Certified Architecture", "Column-Free 25,000 Sq.Ft Floor Plates", "Rooftop Helipad & Executive Club"],
  },
  {
    id: "aura-duplex",
    category: "Flats & Apartments",
    title: "L'Aura Solarium Duplex Penthouses",
    tagline: "Double-height sky duplexes featuring private cantilevered glass lap pools and sunset views.",
    location: "Celestial Sky Boulevard",
    units: "32 Signature Sky Duplexes",
    area: "4,500 – 6,800 Sq.Ft",
    floors: "Floors 32 to 44",
    status: "RERA Registered · Pre-Launch",
    badge: "Sky Duplex",
    image: "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1200&q=80",
    blueprint: "Duplex spatial plan with 22-foot glass walls, imported Calacatta marble staircases, and cantilevered infinity plunge pool.",
    highlights: ["Cantilevered Glass Plunge Pool", "22-Foot Double-Height Living Room", "Dedicated Concierge & Chauffeur Lounge"],
  },
  {
    id: "casa-del-mar",
    category: "Villas",
    title: "Casa Del Mar Cliffside Mansions",
    tagline: "Monolithic travertine seaside estates with infinity waterfall terraces and private beach elevator.",
    location: "Marina Coastal Bluffs",
    units: "18 Sea-Cliff Mansions",
    area: "6,500 – 11,000 Sq.Ft",
    floors: "Cascading 3-Tier Cliffside",
    status: "RERA Approved · Structural Phase",
    badge: "Seaside Cliff Villa",
    image: "https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&w=1200&q=80",
    blueprint: "Cascading cliffside terraces engineered with marine-grade stainless steel and concrete pylons, glass funicular directly to private marina cove.",
    highlights: ["Direct Funicular to Private Beach Cove", "Triple-Tier Infinity Waterfall Pool", "Subterranean Wine Cellar & Tasting Room"],
  },
  {
    id: "sanctuary-eco",
    category: "Gated Communities",
    title: "The Sanctuary Woodlands Eco-Enclave",
    tagline: "Net-zero energy gated community nestled within 80 acres of organic olive groves and equestrian trails.",
    location: "Redwood Valley Preserve",
    units: "110 Sustainable Residences",
    area: "3,500 – 5,800 Sq.Ft",
    floors: "Low-Rise G + 2 Architecture",
    status: "RERA Registered · Under Construction",
    badge: "Eco-Enclave",
    image: "https://images.unsplash.com/photo-1600585154526-990dced4db0d?auto=format&fit=crop&w=1200&q=80",
    blueprint: "Biophilic architectural village with geothermal heating, 100% rainwater harvesting micro-reservoirs, and community equestrian barn.",
    highlights: ["100% Geothermal & Solar Powered", "Championship Equestrian Riding Trails", "Organic Farm-to-Table Community Orchard"],
  },
  {
    id: "kensington-manor",
    category: "Houses & Townhomes",
    title: "Kensington Royal Manor Townhomes",
    tagline: "English Regency inspired brick townhomes with private cobblestone mews and copper bay windows.",
    location: "Belgravia Crescent",
    units: "38 Heritage Townhomes",
    area: "3,800 – 5,200 Sq.Ft",
    floors: "G + 3 Floors + English Basement",
    status: "RERA Certified · Ready for Possession",
    badge: "Regency Townhouses",
    image: "https://images.unsplash.com/photo-1576941089067-2de3c901e126?auto=format&fit=crop&w=1200&q=80",
    blueprint: "Timeless brick facade with hand-carved limestone porticos, private rear carriage house garage, and English garden with antique gas lanterns.",
    highlights: ["Private Cobblestone Mews Access", "Hand-Carved Limestone Porticos", "English Basement with Home Theater & Gym"],
  },
  {
    id: "oasis-dunes",
    category: "Mansion Plots",
    title: "Oasis Dunes Presidential Estate Plots",
    tagline: "Super-prime 1 to 2 acre estate parcels with perimeter date palms, deep artesian water, and helicopter pads.",
    location: "Palm Springs Oasis Belt",
    units: "20 Sovereign Estate Parcels",
    area: "1.0 – 2.5 Acres (43,560 – 108,900 Sq.Ft)",
    floors: "Unrestricted Bespoke Architecture",
    status: "RERA Certified · Ready for Registry",
    badge: "Presidential Plots",
    image: "https://images.unsplash.com/photo-1528728329032-2972f65dfb3f?auto=format&fit=crop&w=1200&q=80",
    blueprint: "Fully serviced mega-estate parcels with individual underground fiber optic rings, private water treatment plants, and private security checkpoints.",
    highlights: ["1.0 to 2.5 Acre Mega Parcels", "Private Helipad Authorization", "Custom Gated Compound Freedom"],
  },
  {
    id: "lumina-tech",
    category: "Commercial Hubs",
    title: "The Lumina Innovation Tech Atrium",
    tagline: "Iconic diagrid glass commercial landmark featuring biophilic indoor waterfalls and AI-controlled energy.",
    location: "Silicon Horizon Corridor",
    units: "Next-Gen Enterprise Headquarters",
    area: "1,200,000 Sq.Ft Total Built-Up",
    floors: "G + 30 Floors",
    status: "RERA Registered · Glass Facade Phase",
    badge: "Innovation Center",
    image: "https://images.unsplash.com/photo-1554469384-e58fac16e23a?auto=format&fit=crop&w=1200&q=80",
    blueprint: "Aerodynamic diamond diagrid exoskeleton with 6-story indoor vertical rainforest atrium, autonomous drone delivery landing deck, and auditorium.",
    highlights: ["6-Story Biophilic Rainforest Atrium", "Smart AI Climate & Light Optimization", "Autonomous Drone Delivery Sky-Port"],
  },
];

export default function ProjectCarousel() {
  const allProjectsRef = useRef<Project[]>(PROJECTS);
  const [projectsList, setProjectsList] = useState<Project[]>(PROJECTS);
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [selectedProjectForModal, setSelectedProjectForModal] = useState<Project | null>(null);
  const [isHovered, setIsHovered] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const update = () => setIsMobileViewport(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  // Synchronous 0ms local filter + background PostgreSQL sync via /api/projects
  useEffect(() => {
    const controller = new AbortController();
    const trimmed = searchQuery.trim();
    const lowerQ = trimmed.toLowerCase();

    const localFiltered = allProjectsRef.current.filter((p) => {
      if (selectedCategory !== "All" && p.category !== selectedCategory) return false;
      if (!lowerQ) return true;
      return (
        p.title.toLowerCase().includes(lowerQ) ||
        p.tagline.toLowerCase().includes(lowerQ) ||
        p.location.toLowerCase().includes(lowerQ) ||
        p.badge.toLowerCase().includes(lowerQ) ||
        p.category.toLowerCase().includes(lowerQ)
      );
    });
    setProjectsList(localFiltered);
    setActiveIndex(0);

    if (selectedCategory === "All" && !trimmed) {
      fetchPublicProjectsCached()
        .then((data) => {
          if (!controller.signal.aborted && data && Array.isArray(data.projects)) {
            allProjectsRef.current = data.projects as Project[];
            setProjectsList(data.projects as Project[]);
            setActiveIndex(0);
          }
        })
        .catch(() => {});
      return () => {
        controller.abort();
      };
    }

    const delayMs = trimmed ? 40 : 0;
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams();
      if (selectedCategory !== "All") params.set("category", selectedCategory);
      if (trimmed) params.set("q", trimmed);

      fetch(`/api/projects?${params.toString()}`, { signal: controller.signal })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!controller.signal.aborted && data && Array.isArray(data.projects)) {
            setProjectsList(data.projects);
            setActiveIndex(0);
          }
        })
        .catch(() => {
          // Keep synchronous local list on transient error or abort
        });
    }, delayMs);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [selectedCategory, searchQuery]);

  // ── 3D CURSOR INTERACTIVE PARALLAX TILT (DIRECT DOM TRANSFORM, ZERO REFLOW/RE-RENDERS) ──
  const carouselContainerRef = useRef<HTMLDivElement>(null);
  const carouselRectRef = useRef<DOMRect | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const parallaxRafRef = useRef<number | null>(null);
  const targetParallaxRef = useRef({ x: 0, y: 0 });
  const isSectionVisibleRef = useRef(true);

  const currentList = projectsList;
  const safeActiveIndex = currentList.length > 0 ? Math.min(activeIndex, currentList.length - 1) : 0;

  const handlePrev = useCallback(() => {
    if (currentList.length === 0) return;
    setActiveIndex((prev) => (prev === 0 ? currentList.length - 1 : prev - 1));
  }, [currentList.length]);

  const handleNext = useCallback(() => {
    if (currentList.length === 0) return;
    setActiveIndex((prev) => (prev === currentList.length - 1 ? 0 : prev + 1));
  }, [currentList.length]);

  useEffect(() => {
    const el = carouselContainerRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => {
        isSectionVisibleRef.current = Boolean(entries[0]?.isIntersecting);
      },
      { threshold: 0.05 }
    );
    obs.observe(el);
    return () => {
      obs.disconnect();
      if (parallaxRafRef.current !== null) cancelAnimationFrame(parallaxRafRef.current);
    };
  }, []);

  // Keyboard arrow navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isSectionVisibleRef.current) return;
      if (e.key === "ArrowLeft") handlePrev();
      if (e.key === "ArrowRight") handleNext();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handlePrev, handleNext]);

  // Gentle auto-glide when idle & visible
  useEffect(() => {
    if (isHovered) return;
    const interval = setInterval(() => {
      if (isSectionVisibleRef.current && document.visibilityState === "visible") {
        handleNext();
      }
    }, 4500);
    return () => clearInterval(interval);
  }, [isHovered, handleNext]);

  // ── 3D CURSOR TRACKING (RAF-COALESCED DOM TRANSFORM) ──
  const applyStageTransform = () => {
    parallaxRafRef.current = null;
    if (!stageRef.current) return;
    const { x, y } = targetParallaxRef.current;
    stageRef.current.style.transform = `rotateY(${x * 9}deg) rotateX(${-y * 5}deg) translateX(${x * 24}px)`;
  };

  const handleMouseEnter = () => {
    setIsHovered(true);
    if (carouselContainerRef.current && !isMobileViewport) {
      carouselRectRef.current = carouselContainerRef.current.getBoundingClientRect();
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!carouselContainerRef.current || isMobileViewport) return;
    const rect =
      carouselRectRef.current ??
      (carouselRectRef.current = carouselContainerRef.current.getBoundingClientRect());
    targetParallaxRef.current.x = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    targetParallaxRef.current.y = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    if (parallaxRafRef.current === null) {
      parallaxRafRef.current = requestAnimationFrame(applyStageTransform);
    }
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    carouselRectRef.current = null;
    targetParallaxRef.current.x = 0;
    targetParallaxRef.current.y = 0;
    if (parallaxRafRef.current === null) {
      parallaxRafRef.current = requestAnimationFrame(applyStageTransform);
    }
  };

  // Drag & Touch interaction
  const startX = useRef<number | null>(null);
  const handleTouchStart = (e: React.TouchEvent | React.MouseEvent) => {
    if ("touches" in e) {
      startX.current = e.touches[0].clientX;
    } else {
      startX.current = e.clientX;
    }
  };

  const handleTouchEnd = (e: React.TouchEvent | React.MouseEvent) => {
    if (startX.current === null) return;
    const endX =
      "changedTouches" in e
        ? e.changedTouches[0].clientX
        : (e as React.MouseEvent).clientX;
    const diff = startX.current - endX;
    if (Math.abs(diff) > 40) {
      if (diff > 0) handleNext();
      else handlePrev();
    }
    startX.current = null;
  };

  return (
    <section
      id="projects"
      className="cv-auto relative pt-14 pb-14 sm:pt-20 sm:pb-20 bg-white dark:bg-[#071324] transition-colors duration-150 overflow-hidden scroll-mt-28"
    >
      {/* ══════════════════════════════════════════════════════════════
          SIDEWAY VERTICAL ARCHITECTURAL WATERMARK LABELS (LEFT & RIGHT)
         ══════════════════════════════════════════════════════════════ */}
      
      {/* Left Sideways Vertical Text */}
      <div className="hidden xl:flex absolute left-4 sm:left-6 top-1/2 -translate-y-1/2 flex-col items-center gap-4 z-20 pointer-events-none select-none">
        <div className="w-px h-16 bg-gradient-to-b from-transparent via-gold-400/50 to-gold-400/20" />
        <span
          className="font-mono text-[10px] tracking-[0.45em] uppercase text-slate-400 dark:text-gold-400/60 font-medium"
          style={{ writingMode: "vertical-rl", transform: "rotate(180deg)" }}
        >
          ANURADHA ARCHITECTURAL PORTFOLIO · EST. 2010
        </span>
        <div className="w-px h-16 bg-gradient-to-t from-transparent via-gold-400/50 to-gold-400/20" />
      </div>

      {/* Right Sideways Vertical Text */}
      <div className="hidden xl:flex absolute right-4 sm:right-6 top-1/2 -translate-y-1/2 flex-col items-center gap-4 z-20 pointer-events-none select-none">
        <div className="w-px h-16 bg-gradient-to-b from-transparent via-gold-400/50 to-gold-400/20" />
        <span
          className="font-mono text-[10px] tracking-[0.45em] uppercase text-slate-400 dark:text-gold-400/60 font-medium"
          style={{ writingMode: "vertical-rl" }}
        >
          CURATED RESIDENCES · GENERATIONAL LANDMARKS
        </span>
        <div className="w-px h-16 bg-gradient-to-t from-transparent via-gold-400/50 to-gold-400/20" />
      </div>

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* ── HEADER ROW: CATEGORY PILL, TITLE & ARROW CONTROLS ── */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 sm:mb-12 gap-6">
          <div className="max-w-2xl">
            {/* Title: Modern font + Lucida Calligraphy accent */}
            <h2 className="font-heading text-3xl sm:text-5xl lg:text-6xl font-normal text-navy-950 dark:text-white tracking-tight leading-tight">
              Featured{" "}
              <span
                className="font-lucida gold-gradient-text italic font-normal drop-shadow-sm"
                style={{ fontFamily: "'Lucida Calligraphy', 'Lucida Handwriting', cursive, serif" }}
              >
                Developments.
              </span>
            </h2>

            <p className="mt-3 font-sans text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed font-light">
              Explore our architectural landmarks crafted with uncompromising attention to light, volume, and material truth.
            </p>
          </div>

          {/* Active Property Counter Badge */}
          <div className="flex items-center gap-3 self-start md:self-auto px-4 py-2 rounded-full bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-sm">
            <span className="w-2 h-2 rounded-full bg-gold-400 animate-pulse" />
            <span className="font-mono text-xs text-slate-700 dark:text-gold-300 tracking-widest uppercase font-bold">
              {currentList.length > 0 ? String(safeActiveIndex + 1).padStart(2, "0") : "00"} / {String(currentList.length).padStart(2, "0")} Properties
            </span>
          </div>
        </div>

        {/* ── POSTGRESQL SEARCH & CATEGORY FILTER BAR ── */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 mb-6">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 sm:pb-0 sm:flex-wrap">
            {["All", "Villas", "Flats & Apartments", "Houses & Townhomes", "Mansion Plots", "Gated Communities", "Commercial Hubs"].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-2 sm:py-1.5 rounded-full text-[11px] font-mono uppercase tracking-wider transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                  selectedCategory === cat
                    ? "gold-gradient-bg text-navy-950 font-bold shadow-sm"
                    : "bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10 hover:border-gold-500/40"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search developments or locations..."
            aria-label="Search architectural developments"
            className="w-full sm:w-64 min-h-[40px] px-3.5 py-2 rounded-full bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs text-navy-950 dark:text-white placeholder-slate-400 focus:outline-none focus:border-gold-500"
          />
        </div>

        {/* ══════════════════════════════════════════════════════════════
            3D CYLINDRICAL CARD ARC CAROUSEL WITH CURSOR PARALLAX ORBIT
           ══════════════════════════════════════════════════════════════ */}
        <div
          ref={carouselContainerRef}
          className="relative min-h-[500px] sm:min-h-[620px] flex items-center justify-center select-none py-4 sm:py-6 mb-2 sm:mb-4"
          style={{ perspective: "1500px", contain: "layout style" }}
          onMouseMove={handleMouseMove}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onMouseDown={handleTouchStart}
          onMouseUp={handleTouchEnd}
        >
          {/* ── LEFT FLOATING ARROW MARK FLANKING THE IMAGES ── */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              handlePrev();
            }}
            aria-label="Previous property"
            className="hidden sm:flex absolute left-4 md:left-6 lg:left-8 top-1/2 -translate-y-1/2 z-40 w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-white/95 dark:bg-[#0B1F3A]/90 hover:bg-gold-500 hover:text-navy-950 dark:hover:bg-gold-500 dark:hover:text-navy-950 text-navy-950 dark:text-white backdrop-blur-2xl border border-slate-200 dark:border-gold-500/40 shadow-[0_10px_35px_rgba(0,0,0,0.3)] items-center justify-center transition-all duration-300 hover:scale-110 active:scale-95 group cursor-pointer"
          >
            <ChevronLeft className="w-6 h-6 group-hover:-translate-x-0.5 transition-transform text-gold-500 group-hover:text-navy-950 dark:text-gold-300" />
          </button>

          {/* ── RIGHT FLOATING ARROW MARK FLANKING THE IMAGES ── */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              handleNext();
            }}
            aria-label="Next property"
            className="hidden sm:flex absolute right-4 md:right-6 lg:right-8 top-1/2 -translate-y-1/2 z-40 w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-white/95 dark:bg-[#0B1F3A]/90 hover:bg-gold-500 hover:text-navy-950 dark:hover:bg-gold-500 dark:hover:text-navy-950 text-navy-950 dark:text-white backdrop-blur-2xl border border-slate-200 dark:border-gold-500/40 shadow-[0_10px_35px_rgba(0,0,0,0.3)] items-center justify-center transition-all duration-300 hover:scale-110 active:scale-95 group cursor-pointer"
          >
            <ChevronRight className="w-6 h-6 group-hover:translate-x-0.5 transition-transform text-gold-500 group-hover:text-navy-950 dark:text-gold-300" />
          </button>
          {/* 3D Orbiting Stage reacting to cursor left/right & up/down movement */}
          <div
            ref={stageRef}
            className="relative w-full h-full flex items-center justify-center transition-transform duration-100 ease-out"
            style={{
              transformStyle: "preserve-3d",
            }}
          >
            {currentList.length === 0 && (
              <div className="p-8 rounded-3xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-center max-w-md">
                <p className="text-sm font-semibold text-navy-950 dark:text-white">
                  No developments matched your filter.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory("All");
                    setSearchQuery("");
                  }}
                  className="mt-3 px-4 py-1.5 rounded-full gold-gradient-bg text-navy-950 text-xs font-bold uppercase tracking-wider"
                >
                  Reset Filters
                </button>
              </div>
            )}
            {currentList.map((project, idx) => {
              const total = currentList.length;
              let offset = idx - safeActiveIndex;
              // Seamless circular cylindrical wrapping so shortest distance is always used
              // When activeIndex is 0 (first image), the last image (idx = total-1) wraps to offset -1 (shows on the left!)
              // When activeIndex is last image, the first image (idx = 0) wraps to offset +1 (shows on the right!)
              while (offset > total / 2) offset -= total;
              while (offset < -total / 2) offset += total;

              // Only keep cards in or near the visible arc mounted (up to 7 cards instead of 16)
              if (Math.abs(offset) > 3) return null;

              const isCenter = offset === 0;

              // Cylindrical Arc Math
              // Outer cards turn inwards (-26deg, -48deg etc) creating a concave 3D cylindrical arc!
              const angle = offset * -26;
              const translateX = offset * (isMobileViewport ? 285 : 340);
              const translateZ = isCenter ? 40 : -Math.abs(offset) * 140;
              const opacity = isCenter ? 1 : Math.max(0.25, 1 - Math.abs(offset) * 0.38);
              const scale = isCenter ? (isMobileViewport ? 1 : 1.05) : Math.max(0.72, 1 - Math.abs(offset) * 0.12);
              const zIndex = 30 - Math.abs(offset) * 5;

              return (
                <div
                  key={project.id}
                  onClick={() => setActiveIndex(idx)}
                  className={`absolute w-full max-w-[calc(100vw-2.25rem)] sm:max-w-[440px] md:max-w-[460px] transition-all duration-150 ease-out cursor-pointer ${
                    isCenter ? "pointer-events-auto" : "hover:opacity-95"
                  }`}
                  style={{
                    transformStyle: "preserve-3d",
                    transform: `translateX(${translateX}px) translateZ(${translateZ}px) rotateY(${angle}deg) scale(${scale})`,
                    opacity,
                    zIndex,
                    visibility: Math.abs(offset) > 2 ? "hidden" : "visible",
                  }}
                >
                  <TiltCard tiltAmount={isCenter ? 6 : 0} duration={0.4}>
                    <div
                      className={`rounded-3xl overflow-hidden bg-white dark:bg-[#06101E] border ${
                        isCenter
                          ? "border-gold-500 shadow-2xl dark:shadow-[0_20px_60px_rgba(212,167,44,0.25)] ring-1 ring-gold-500/50"
                          : "border-slate-200 dark:border-white/10 shadow-lg"
                      } group transition-all duration-300`}
                    >
                      {/* Card Image Banner */}
                      <div className="relative h-60 sm:h-72 w-full overflow-hidden bg-navy-950">
                        <img
                          src={project.image}
                          alt={project.title}
                          width={1200}
                          height={800}
                          loading={isCenter ? "eager" : "lazy"}
                          decoding="async"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-150 brightness-95"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-navy-950 via-navy-950/30 to-transparent" />

                        {/* Badges Row */}
                        <div className="absolute top-4 left-4 right-4 flex items-center justify-between gap-2">
                          <span className="px-3 py-1 rounded-full text-[10px] font-mono uppercase tracking-wider bg-navy-950/85 backdrop-blur-md text-gold-400 border border-gold-500/40">
                            {project.badge}
                          </span>
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-mono bg-emerald-500/25 text-emerald-300 backdrop-blur-md border border-emerald-500/40 font-semibold">
                            {project.status.split("·")[0]}
                          </span>
                        </div>

                        {/* Location & Title */}
                        <div className="absolute bottom-4 left-4 right-4">
                          <div className="flex items-center gap-1.5 text-xs text-slate-300 mb-1">
                            <MapPin className="w-3.5 h-3.5 text-gold-400 shrink-0" />
                            <span className="truncate">{project.location}</span>
                          </div>
                          <h3
                            className="font-lucida text-lg sm:text-xl text-white font-normal truncate drop-shadow-md"
                            style={{ fontFamily: "'Lucida Calligraphy', 'Lucida Bright', cursive, serif" }}
                          >
                            {project.title}
                          </h3>
                        </div>
                      </div>

                      {/* Card Body Details */}
                      <div className="p-5 sm:p-6 space-y-4">
                        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed font-light">
                          {project.tagline}
                        </p>

                        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-white/10 text-xs">
                          <div className="bg-slate-50 dark:bg-white/5 p-2 rounded-xl">
                            <span className="text-[10px] font-mono text-slate-400 uppercase block">Scale</span>
                            <span className="font-semibold text-navy-900 dark:text-slate-200">{project.units}</span>
                          </div>
                          <div className="bg-slate-50 dark:bg-white/5 p-2 rounded-xl">
                            <span className="text-[10px] font-mono text-slate-400 uppercase block">Area</span>
                            <span className="font-semibold text-navy-900 dark:text-slate-200">{project.area}</span>
                          </div>
                        </div>

                        {/* Modal Trigger Button */}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedProjectForModal(project);
                          }}
                          className="w-full py-2.5 rounded-xl bg-navy-900/5 dark:bg-white/5 hover:bg-gold-500 hover:text-navy-950 dark:hover:bg-gold-500 dark:hover:text-navy-950 text-navy-900 dark:text-white border border-navy-900/10 dark:border-white/10 font-heading font-semibold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all duration-300 shadow-sm"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View Blueprint & Details</span>
                        </button>
                      </div>
                    </div>
                  </TiltCard>
                </div>
              );
            })}
          </div>
        </div>

        {/* Mobile Carousel Controls (replaces flanking overlay arrows on <640px) */}
        {currentList.length > 1 && (
          <div className="flex sm:hidden items-center justify-center gap-4 mt-2">
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous property"
              className="w-11 h-11 rounded-full bg-white dark:bg-[#0B1F3A] border border-slate-200 dark:border-gold-500/40 text-navy-950 dark:text-gold-300 shadow-md flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <span className="font-mono text-xs text-slate-600 dark:text-slate-300 min-w-[64px] text-center">
              {String(safeActiveIndex + 1).padStart(2, "0")} / {String(currentList.length).padStart(2, "0")}
            </span>
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next property"
              className="w-11 h-11 rounded-full bg-white dark:bg-[#0B1F3A] border border-slate-200 dark:border-gold-500/40 text-navy-950 dark:text-gold-300 shadow-md flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        )}
      </div>

      {/* ══════════════════════════════════════════════════════════════
          ARCHITECTURAL BLUEPRINT & PROPERTY DETAILS MODAL
         ══════════════════════════════════════════════════════════════ */}
      {selectedProjectForModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-2xl animate-fade-in">
          <div className="relative w-full max-w-2xl bg-[#06101E] border border-gold-500/50 rounded-2xl sm:rounded-3xl p-5 sm:p-8 shadow-2xl text-white max-h-[90dvh] overflow-y-auto">
            <button
              onClick={() => setSelectedProjectForModal(null)}
              aria-label="Close Blueprint Details"
              className="absolute top-4 right-4 sm:top-5 sm:right-5 w-10 h-10 rounded-full bg-white/10 hover:bg-gold-500 hover:text-navy-950 text-white flex items-center justify-center transition-all"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 text-gold-400 font-mono text-[11px] sm:text-xs uppercase tracking-widest mb-2 pr-12">
              <Building className="w-4 h-4 shrink-0" />
              <span>Architectural Blueprint Specification</span>
            </div>

            <h2
              className="font-lucida text-xl sm:text-3xl text-white mb-1 font-normal pr-12"
              style={{ fontFamily: "'Lucida Calligraphy', 'Lucida Bright', cursive, serif" }}
            >
              {selectedProjectForModal.title}
            </h2>
            <p className="text-sm text-gold-400 font-mono mb-6">
              {selectedProjectForModal.location} · {selectedProjectForModal.floors}
            </p>

            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-white/5 border border-white/10">
                <span className="font-mono text-xs uppercase text-slate-400 block mb-1">
                  Floor Plate & Spatial Layout
                </span>
                <p className="text-sm text-slate-200 leading-relaxed font-light">
                  {selectedProjectForModal.blueprint}
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-white/5 border border-white/10">
                <span className="font-mono text-xs uppercase text-slate-400 block mb-2">
                  Key Architectural Highlights
                </span>
                <ul className="space-y-2">
                  {selectedProjectForModal.highlights.map((h, i) => (
                    <li key={i} className="flex items-center gap-2 text-xs text-slate-300">
                      <CheckCircle className="w-4 h-4 text-gold-400 shrink-0" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="p-3 rounded-xl bg-gold-500/10 border border-gold-500/20 text-center">
                <span className="font-mono text-[10px] text-gold-300 tracking-wider uppercase">
                  Illustrative Architectural Concept · ANURADHA CONSTRUCTION
                </span>
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <a
                href="#contact"
                onClick={() => setSelectedProjectForModal(null)}
                className="px-6 py-3 rounded-full gold-gradient-bg text-navy-950 font-heading font-bold text-xs uppercase tracking-wider shadow-glass-gold"
              >
                Request Blueprint Consultation
              </a>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
