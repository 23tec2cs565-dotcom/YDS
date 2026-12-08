"use client";
// src/views/ProjectDetail.tsx
// Editorial Architectural Case-Study Page for Younick Design Studio

import React, { useState, useMemo, useEffect, useCallback } from "react";
import Link from "next/link";
import { useParams, notFound } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  MapPin,
  Calendar,
  Layers,
  Sparkles,
  Share2,
  Check,
  CheckCircle2,
  MessageCircle,
  Play,
  Image as ImageIcon,
  Film,
  Building2,
  IndianRupee,
  Maximize2,
  LayoutGrid,
  RectangleHorizontal,
  ArrowUpRight,
  ArrowRight,
  X,
  Compass,
  Star,
  Quote,
} from "lucide-react";
import SEOHead from "../components/SEOHead";
import { projects as defaultProjects } from "../data/projects";
import { useProjects, useTestimonials } from "../hooks/useSanityData";
import { safeCapture } from "../utils/analytics";
import { getProjectSeoTitle } from "../utils/seo";
import { getCategoryStyles } from "../utils/categoryStyles";
import { handleImgError, handleAvatarError } from "../utils/imageFallback";
import { getSimilarProjects } from "../utils/recommendation";

const slugify = (s?: string) =>
  (s || "").toString().trim().toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");

const formatIndex = (idx: number) => String(idx + 1).padStart(2, "0");

const ProjectDetail: React.FC = () => {
  const params = useParams();
  const slug = params?.slug as string;
  const { projects: sanityProjects, loading } = useProjects();
  const { testimonials } = useTestimonials();

  // Combine localStorage dynamic projects + Sanity + default projects
  const allProjects = useMemo(() => {
    try {
      if (typeof window !== "undefined") {
        const stored = localStorage.getItem("younick_dynamic_projects");
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) {
            return [...parsed, ...sanityProjects];
          }
        }
      }
    } catch {
      // ignore localStorage errors
    }
    return sanityProjects.length ? sanityProjects : defaultProjects;
  }, [sanityProjects]);

  // Target project lookup
  const { project, prevProject, nextProject } = useMemo(() => {
    if (!slug) return { project: null, prevProject: null, nextProject: null };
    const clean = slug.toLowerCase().trim();
    const index = allProjects.findIndex(
      (p) =>
        (p.slug && p.slug.toLowerCase() === clean) ||
        (p.id && p.id.toLowerCase() === clean) ||
        slugify(p.title) === clean
    );
    if (index === -1) return { project: null, prevProject: null, nextProject: null };
    const prev = index > 0 ? allProjects[index - 1] : allProjects[allProjects.length - 1];
    const next = index < allProjects.length - 1 ? allProjects[index + 1] : allProjects[0];
    return {
      project: allProjects[index],
      prevProject: allProjects.length > 1 ? prev : null,
      nextProject: allProjects.length > 1 ? next : null,
    };
  }, [slug, allProjects]);

  const imagesList: string[] = useMemo(() => {
    if (project?.images && project.images.length > 0) return project.images;
    if (project?.image) return [project.image];
    return [];
  }, [project]);

  const videosList: string[] = useMemo(() => {
    return project?.videos && project.videos.length > 0 ? project.videos : [];
  }, [project]);

  const [activeMediaTab, setActiveMediaTab] = useState<"photos" | "videos">("photos");
  const [galleryMode, setGalleryMode] = useState<"stage" | "grid">("stage");
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [activeVideoIdx, setActiveVideoIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);

  // Reset gallery indices cleanly when switching between project routes
  useEffect(() => {
    setActiveMediaTab(imagesList.length === 0 && videosList.length > 0 ? "videos" : "photos");
    setGalleryMode("stage");
    setActivePhotoIdx(0);
    setActiveVideoIdx(0);
    setLightboxOpen(false);
  }, [slug, imagesList.length, videosList.length]);

  // Scroll progress indicator
  useEffect(() => {
    const onScroll = () => {
      const total = document.documentElement.scrollHeight - window.innerHeight;
      if (total > 0) {
        setScrollProgress(Math.min(100, Math.max(0, (window.scrollY / total) * 100)));
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Track analytics
  useEffect(() => {
    if (project) {
      safeCapture("project_case_study_viewed", {
        project_id: project.id,
        project_slug: project.slug,
        title: project.title,
        category: project.category,
        location: project.location,
      });
      window.scrollTo(0, 0);
    }
  }, [project]);

  // Lightbox keyboard navigation
  useEffect(() => {
    if (!lightboxOpen || imagesList.length === 0) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxOpen(false);
      if (e.key === "ArrowLeft") {
        setActivePhotoIdx((prev) => (prev === 0 ? imagesList.length - 1 : prev - 1));
      }
      if (e.key === "ArrowRight") {
        setActivePhotoIdx((prev) => (prev === imagesList.length - 1 ? 0 : prev + 1));
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [lightboxOpen, imagesList.length]);

  // Related projects ranked by category, location & scope similarity
  const relatedProjects = useMemo(() => {
    if (!project) return [];
    const currentKey = (project.slug || project.id || "").toLowerCase();
    const candidates = allProjects.filter(
      (p) => (p.slug || p.id || "").toLowerCase() !== currentKey && p.id !== project.id
    );
    return getSimilarProjects(project, candidates, 3);
  }, [project, allProjects]);

  // Resolve client review for this project (direct project.review or matching testimonial)
  const projectReview = useMemo(() => {
    if (!project) return null;
    if (project.review && project.review.quote) {
      return {
        quote: project.review.quote,
        author: project.review.author,
        role: project.review.role || "Verified Client",
        rating: project.review.rating ?? 5,
        location: project.location,
        avatarUrl: undefined as string | undefined,
        date: project.review.date || project.completionDate,
      };
    }

    const pSlug = (project.slug || project.id || "").toLowerCase();
    const pTitle = (project.title || "").toLowerCase();
    const pClient = (project.clientContact || "")
      .replace(/\b(mr|mrs|ms|dr)\.?\s+/gi, "")
      .trim()
      .toLowerCase();

    const matched = (testimonials || []).find((t) => {
      const tProj = (t.project || "").trim().toLowerCase();
      if (tProj && (tProj === pSlug || tProj === pTitle || pTitle.includes(tProj))) {
        return true;
      }
      const tFirst = (t.name || "").trim().toLowerCase().split(/\s+/)[0];
      return Boolean(pClient && tFirst && tFirst.length > 2 && pClient.includes(tFirst));
    });

    if (matched) {
      return {
        quote: matched.quote,
        author: matched.name,
        role: matched.role || "Client",
        rating: matched.rating ?? 5,
        location: matched.location || project.location,
        avatarUrl: matched.avatarUrl,
        date: project.completionDate,
      };
    }

    return null;
  }, [project, testimonials]);

  const handleShare = useCallback(() => {
    if (navigator.share) {
      navigator
        .share({
          title: `${project?.title} | Younick Design Studio`,
          text: project?.description,
          url: window.location.href,
        })
        .catch(() => {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }, [project]);

  if (loading && !project) {
    return (
      <div className="min-h-screen bg-[#FAF8F4] flex flex-col items-center justify-center text-center px-6">
        <div className="text-xs font-bold uppercase tracking-[0.3em] text-[#8C6226] animate-pulse mb-4">
          Loading Project Case Study...
        </div>
        <div className="w-24 h-[2px] bg-[#E6DEC9] overflow-hidden relative rounded-full">
          <div
            className="absolute top-0 bottom-0 left-0 w-1/2 bg-[#B08D57] rounded-full animate-marquee"
            style={{ animationDuration: "1.2s" }}
          />
        </div>
      </div>
    );
  }

  if (!project) {
    notFound();
    return null;
  }

  const siteUrl = "https://studioyounick.vercel.app";
  const canonicalUrl = `${siteUrl}/projects/${project.slug || project.id}`;
  const ogImage = project.image?.startsWith("http")
    ? project.image
    : `${siteUrl}${project.image || "/assets/og/hero-1200.webp"}`;

  // Structured data schema for Google Rich Results
  const projectSchema = {
    "@context": "https://schema.org",
    "@type": "ItemPage",
    name: `${project.title} — ${project.subtitle || project.category} in Jaipur`,
    description: project.longDescription || project.description,
    url: canonicalUrl,
    image: imagesList.map((img: string) => (img.startsWith("http") ? img : `${siteUrl}${img}`)),
    breadcrumb: {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${siteUrl}/` },
        { "@type": "ListItem", position: 2, name: "Projects", item: `${siteUrl}/projects` },
        { "@type": "ListItem", position: 3, name: project.title, item: canonicalUrl },
      ],
    },
    mainEntity: {
      "@type": "VisualArtwork",
      name: project.title,
      description: project.longDescription || project.description,
      creator: {
        "@type": "Organization",
        name: "Younick Design Studio",
        url: siteUrl,
      },
      locationCreated: {
        "@type": "Place",
        name: project.location || "Jaipur, Rajasthan",
      },
    },
  };

  const whatsappMessage = encodeURIComponent(
    `Hi Younick Design Studio, I saw your signature project "${project.title}" on your website and would like to discuss a similar design/construction project.`
  );

  const focalX = project.focalPoint?.x ?? 0.5;
  const focalY = project.focalPoint?.y ?? 0.5;
  const focalObjectPosition = `${Math.round(focalX * 100)}% ${Math.round(focalY * 100)}%`;

  return (
    <>
      <SEOHead
        seo={{
          title: getProjectSeoTitle(project.slug || project.id, project.title, project.category),
          description: `${project.description} Delivered by Younick Design Studio in ${project.location}. Explore photos, specifications, and execution details.`,
          url: `/projects/${project.slug || project.id}`,
          image: ogImage,
          keywords: `${project.title.toLowerCase()}, ${project.category.toLowerCase()} jaipur, interior design ${project.location.toLowerCase()}, younick design studio portfolio, luxury architecture jaipur`,
        }}
        type="article"
        schema={projectSchema}
      />

      {/* Reading Progress Bar */}
      <div className="fixed top-0 left-0 right-0 z-[60] h-[3px] bg-transparent pointer-events-none">
        <div
          className="h-full bg-gradient-to-r from-[#E6B566] via-[#B08D57] to-[#8C6226] transition-all duration-150"
          style={{ width: `${scrollProgress}%` }}
        />
      </div>

      <article className="relative bg-[#FAF8F4] text-[#0B1220] selection:bg-[#E6B566]/30 selection:text-[#0B1220]">
        {/* ══════════════════════════════════════════════════════════════
            LAYER 1: WARM ARCHITECTURAL EDITORIAL HEADER
           ══════════════════════════════════════════════════════════════ */}
        <section className="relative overflow-hidden bg-gradient-to-b from-[#FAF7F1] via-[#FDFCF9] to-[#F4EFE6] pt-28 sm:pt-32 pb-12 sm:pb-16 border-b border-[#E5DEC9]">
          {/* Subtle Architectural Grid & Warm Ambient Wash */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.38]"
            style={{
              backgroundImage:
                "linear-gradient(to right, rgba(176,141,87,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(176,141,87,0.08) 1px, transparent 1px)",
              backgroundSize: "64px 64px",
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 right-0 w-[560px] h-[420px] rounded-full bg-[radial-gradient(circle,rgba(230,181,102,0.18),transparent_65%)] blur-2xl"
          />

          <div className="relative max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-10">
            {/* Top Breadcrumb & Actions */}
            <div className="flex flex-wrap items-center justify-between gap-4 mb-10">
              <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs sm:text-sm text-gray-500">
                <Link href="/" className="hover:text-[#8C6226] transition-colors">
                  Home
                </Link>
                <span className="text-gray-300">/</span>
                <Link href="/projects" className="hover:text-[#8C6226] transition-colors">
                  Projects
                </Link>
                <span className="text-gray-300">/</span>
                <span className="text-[#0B1220] font-medium truncate max-w-[180px] sm:max-w-xs">
                  {project.title}
                </span>
              </nav>

              <div className="flex items-center gap-2.5">
                <button
                  onClick={handleShare}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-[#E5DEC9] hover:border-[#B08D57] text-[#0B1220] text-xs sm:text-sm font-medium shadow-xs transition-all cursor-pointer"
                  aria-label="Share this project"
                >
                  {copied ? <Check size={14} className="text-emerald-600" /> : <Share2 size={14} className="text-[#8C6226]" />}
                  <span>{copied ? "Link Copied" : "Share"}</span>
                </button>

                <Link
                  href="/projects"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0B1220] hover:bg-[#1C2434] text-white text-xs sm:text-sm font-medium shadow-xs transition-all"
                >
                  <ChevronLeft size={15} />
                  <span>All Projects</span>
                </Link>
              </div>
            </div>

            {/* Editorial Title Block */}
            <motion.header
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
              className="max-w-5xl"
            >
              <div className="flex flex-wrap items-center gap-3 mb-5">
                <span
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full border text-[11px] font-bold uppercase tracking-[0.18em] ${getCategoryStyles(
                    project.category
                  )}`}
                >
                  <Layers size={12} />
                  {project.category}
                </span>

                {project.featured && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0B1220] text-[#E6B566] text-[10px] font-bold uppercase tracking-[0.18em]">
                    <Sparkles size={11} />
                    Signature Case Study
                  </span>
                )}
              </div>

              <h1 className="text-4xl sm:text-6xl lg:text-[72px] font-serif text-[#0B1220] leading-[0.98] tracking-[-0.025em] mb-4">
                {project.title}
              </h1>

              {project.subtitle && (
                <p className="text-lg sm:text-2xl text-[#8C6226] font-serif italic font-normal max-w-3xl leading-relaxed">
                  {project.subtitle}
                </p>
              )}
            </motion.header>

            {/* Architectural Blueprint Title-Block Specs Ribbon */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
              className="mt-10 grid grid-cols-2 lg:grid-cols-4 bg-white/85 backdrop-blur-sm border border-[#E5DEC9] rounded-2xl overflow-hidden shadow-[0_12px_36px_-18px_rgba(11,18,32,0.12)] divide-y lg:divide-y-0 divide-x divide-[#EAE3D2]"
            >
              <div className="p-4 sm:p-5 flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#FAF5EC] border border-[#EADBC2] flex items-center justify-center text-[#8C6226] shrink-0">
                  <MapPin size={16} />
                </div>
                <div className="min-w-0">
                  <span className="block text-[10px] uppercase tracking-[0.2em] text-gray-500 font-semibold">
                    Site Location
                  </span>
                  <span className="block text-sm sm:text-base font-medium text-[#0B1220] mt-0.5 leading-snug">
                    {project.location}
                  </span>
                </div>
              </div>

              {project.area ? (
                <div className="p-4 sm:p-5 flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[#FAF5EC] border border-[#EADBC2] flex items-center justify-center text-[#8C6226] shrink-0">
                    <Building2 size={16} />
                  </div>
                  <div className="min-w-0">
                    <span className="block text-[10px] uppercase tracking-[0.2em] text-gray-500 font-semibold">
                      Floor Plate
                    </span>
                    <span className="block text-sm sm:text-base font-medium font-mono-num text-[#0B1220] mt-0.5">
                      {project.area}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="p-4 sm:p-5 flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[#FAF5EC] border border-[#EADBC2] flex items-center justify-center text-[#8C6226] shrink-0">
                    <Compass size={16} />
                  </div>
                  <div className="min-w-0">
                    <span className="block text-[10px] uppercase tracking-[0.2em] text-gray-500 font-semibold">
                      Discipline
                    </span>
                    <span className="block text-sm sm:text-base font-medium text-[#0B1220] mt-0.5">
                      {project.category}
                    </span>
                  </div>
                </div>
              )}

              {project.budget ? (
                <div className="p-4 sm:p-5 flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[#FAF5EC] border border-[#EADBC2] flex items-center justify-center text-[#8C6226] shrink-0">
                    <IndianRupee size={16} />
                  </div>
                  <div className="min-w-0">
                    <span className="block text-[10px] uppercase tracking-[0.2em] text-gray-500 font-semibold">
                      Execution Scale
                    </span>
                    <span className="block text-sm sm:text-base font-medium font-mono-num text-[#0B1220] mt-0.5">
                      {project.budget}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="p-4 sm:p-5 flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[#FAF5EC] border border-[#EADBC2] flex items-center justify-center text-[#8C6226] shrink-0">
                    <Layers size={16} />
                  </div>
                  <div className="min-w-0">
                    <span className="block text-[10px] uppercase tracking-[0.2em] text-gray-500 font-semibold">
                      Deliverables
                    </span>
                    <span className="block text-sm sm:text-base font-medium font-mono-num text-[#0B1220] mt-0.5">
                      {project.workScope?.length || 4} Key Phases
                    </span>
                  </div>
                </div>
              )}

              <div className="p-4 sm:p-5 flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#FAF5EC] border border-[#EADBC2] flex items-center justify-center text-[#8C6226] shrink-0">
                  <Calendar size={16} />
                </div>
                <div className="min-w-0">
                  <span className="block text-[10px] uppercase tracking-[0.2em] text-gray-500 font-semibold">
                    Handover
                  </span>
                  <span className="block text-sm sm:text-base font-medium font-mono-num text-[#0B1220] mt-0.5">
                    {project.completionDate || "Completed"}
                  </span>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* ══════════════════════════════════════════════════════════════
            LAYER 2: OBSIDIAN MUSEUM GALLERY STAGE (HIGH-CONTRAST MEDIA)
           ══════════════════════════════════════════════════════════════ */}
        <section className="relative overflow-hidden bg-[#111317] text-white py-10 sm:py-14 border-b border-white/10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(230,181,102,0.08),transparent_60%)]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-32 top-20 h-80 w-80 rounded-full border border-white/[0.035] sm:h-[30rem] sm:w-[30rem]"
          />

          <div className="relative max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
            {/* Gallery Controls Header */}
            <div className="flex flex-col gap-5 mb-6 sm:flex-row sm:items-end sm:justify-between sm:gap-8">
              <div className="max-w-xl">
                <div className="flex items-center gap-3 mb-3">
                  <span className="h-px w-8 bg-[#E6B566]" />
                  <span className="text-[10px] sm:text-[11px] font-mono font-semibold uppercase tracking-[0.24em] text-[#E6B566]">
                    Project archive
                  </span>
                </div>
                <h2 className="font-serif text-2xl sm:text-3xl lg:text-4xl tracking-tight text-white">
                  A closer look
                </h2>
                <p className="mt-2 text-sm sm:text-base leading-relaxed text-white/55">
                  Explore the finished spaces through photographs and on-site walkthroughs.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
              {/* Media Type Switcher */}
              <div className="inline-flex max-w-full items-center gap-0.5 p-1 rounded-full bg-white/[0.06] border border-white/10 shadow-inner shadow-black/20">
                {imagesList.length > 0 && (
                  <button
                    onClick={() => setActiveMediaTab("photos")}
                    className={`inline-flex items-center gap-2 px-3 sm:px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                      activeMediaTab === "photos"
                        ? "bg-[#E6B566] text-[#111317] shadow-[0_3px_14px_rgba(230,181,102,0.18)]"
                        : "text-gray-300 hover:text-white"
                    }`}
                  >
                    <ImageIcon size={15} />
                    <span>Photography ({imagesList.length})</span>
                  </button>
                )}

                {videosList.length > 0 && (
                  <button
                    onClick={() => setActiveMediaTab("videos")}
                    className={`inline-flex items-center gap-2 px-3 sm:px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                      activeMediaTab === "videos"
                        ? "bg-[#E6B566] text-[#111317] shadow-[0_3px_14px_rgba(230,181,102,0.18)]"
                        : "text-gray-300 hover:text-white"
                    }`}
                  >
                    <Film size={15} />
                    <span>Site Walkthroughs ({videosList.length})</span>
                  </button>
                )}
              </div>

              {/* Right Controls: Stage vs Contact-Sheet Grid + Fullscreen */}
              {activeMediaTab === "photos" && imagesList.length > 1 && (
                <div className="flex items-center gap-2">
                  <div className="inline-flex items-center p-1 rounded-full bg-white/[0.06] border border-white/10">
                    <button
                      onClick={() => setGalleryMode("stage")}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer ${
                        galleryMode === "stage"
                          ? "bg-white text-[#111317]"
                          : "text-gray-300 hover:text-white"
                      }`}
                      aria-label="Cinema stage view"
                    >
                      <RectangleHorizontal size={14} />
                      <span className="hidden sm:inline">Stage</span>
                    </button>
                    <button
                      onClick={() => setGalleryMode("grid")}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer ${
                        galleryMode === "grid"
                          ? "bg-white text-[#111317]"
                          : "text-gray-300 hover:text-white"
                      }`}
                      aria-label="Gallery grid view"
                    >
                      <LayoutGrid size={14} />
                      <span className="hidden sm:inline">Contact Sheet</span>
                    </button>
                  </div>

                  {galleryMode === "stage" && (
                    <button
                      onClick={() => setLightboxOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/[0.06] hover:bg-[#E6B566] hover:text-[#111317] border border-white/10 text-xs font-medium text-white transition-all cursor-pointer"
                      aria-label="Open fullscreen lightbox"
                    >
                      <Maximize2 size={14} />
                      <span className="hidden sm:inline">Fullscreen</span>
                    </button>
                  )}
                </div>
              )}
              </div>
            </div>

            {/* ── Photography Mode: Stage View ── */}
            {activeMediaTab === "photos" && galleryMode === "stage" && imagesList.length > 0 && (
              <div className="space-y-5">
                <div className="relative aspect-[16/10] sm:aspect-[16/9] max-h-[560px] w-full rounded-2xl sm:rounded-3xl overflow-hidden bg-[#090A0C] border border-white/15 shadow-[0_24px_60px_-28px_rgba(0,0,0,0.8)] ring-1 ring-white/[0.03] group flex items-center justify-center">
                  {/* Ambient Edge Backdrop */}
                  <img
                    src={imagesList[activePhotoIdx]}
                    alt=""
                    aria-hidden="true"
                    className="absolute inset-0 w-full h-full object-cover blur-3xl opacity-25 scale-110 pointer-events-none select-none"
                  />

                  <AnimatePresence mode="wait">
                    <motion.img
                      key={imagesList[activePhotoIdx]}
                      src={imagesList[activePhotoIdx]}
                      alt={`${project.title} — ${project.category} photo ${activePhotoIdx + 1}`}
                      title={`${project.title} by Younick Design Studio`}
                      style={{ objectPosition: focalObjectPosition }}
                      className="relative z-10 w-full h-full object-contain select-none cursor-zoom-in"
                      onClick={() => setLightboxOpen(true)}
                      initial={{ opacity: 0.2, scale: 1.015 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0.2 }}
                      transition={{ duration: 0.35, ease: "easeOut" }}
                      onError={handleImgError}
                    />
                  </AnimatePresence>

                  {/* Subtle bottom gradient for badge legibility */}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/75 via-black/25 to-transparent z-10" />

                  {/* Prev / Next Floating Controls */}
                  {imagesList.length > 1 && (
                    <>
                      <button
                        onClick={() =>
                          setActivePhotoIdx((prev) => (prev === 0 ? imagesList.length - 1 : prev - 1))
                        }
                        className="absolute left-4 top-1/2 -translate-y-1/2 z-20 p-3 sm:p-3.5 rounded-full bg-black/55 hover:bg-[#E6B566] text-white hover:text-[#111317] backdrop-blur-md border border-white/15 transition-all opacity-90 sm:opacity-0 sm:group-hover:opacity-100 cursor-pointer"
                        aria-label="Previous image"
                      >
                        <ChevronLeft size={20} />
                      </button>
                      <button
                        onClick={() =>
                          setActivePhotoIdx((prev) => (prev === imagesList.length - 1 ? 0 : prev + 1))
                        }
                        className="absolute right-4 top-1/2 -translate-y-1/2 z-20 p-3 sm:p-3.5 rounded-full bg-black/55 hover:bg-[#E6B566] text-white hover:text-[#111317] backdrop-blur-md border border-white/15 transition-all opacity-90 sm:opacity-0 sm:group-hover:opacity-100 cursor-pointer"
                        aria-label="Next image"
                      >
                        <ChevronRight size={20} />
                      </button>
                    </>
                  )}

                  {/* Bottom Plate Bar */}
                  <div className="absolute bottom-4 left-4 right-4 z-20 flex items-center justify-between gap-3 pointer-events-none">
                    <div className="px-3.5 py-1.5 rounded-full bg-black/65 backdrop-blur-md border border-white/10 text-[11px] uppercase tracking-[0.2em] text-white/80 font-mono">
                      Plate {formatIndex(activePhotoIdx)} / {formatIndex(imagesList.length - 1)}
                    </div>
                    <button
                      type="button"
                      onClick={() => setLightboxOpen(true)}
                      className="pointer-events-auto inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-black/65 hover:bg-black/90 backdrop-blur-md border border-white/10 text-[11px] uppercase tracking-[0.16em] text-[#E6B566] transition cursor-pointer"
                    >
                      <Maximize2 size={12} />
                      <span>Expand</span>
                    </button>
                  </div>
                </div>

                {/* Numbered Architectural Filmstrip */}
                {imagesList.length > 1 && (
                  <div className="flex gap-2.5 overflow-x-auto pb-2 pt-1 scrollbar-thin">
                    {imagesList.map((img: string, idx: number) => {
                      const isActive = activePhotoIdx === idx;
                      return (
                        <button
                          key={idx}
                          onClick={() => setActivePhotoIdx(idx)}
                          className={`group relative w-20 sm:w-28 aspect-[4/3] rounded-xl overflow-hidden shrink-0 border-2 transition-all duration-200 cursor-pointer ${
                            isActive
                              ? "border-[#E6B566] ring-2 ring-[#E6B566]/30 opacity-100"
                              : "border-white/10 opacity-55 hover:opacity-95 hover:border-white/30"
                          }`}
                          aria-label={`Select photo ${idx + 1}`}
                        >
                          <img
                            src={img}
                            alt={`Thumbnail ${idx + 1}`}
                            className="w-full h-full object-cover"
                            onError={handleImgError}
                            loading="lazy"
                          />
                          <span
                            className={`absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${
                              isActive
                                ? "bg-[#E6B566] text-[#111317]"
                                : "bg-black/70 text-white/80"
                            }`}
                          >
                            {formatIndex(idx)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* ── Photography Mode: Contact Sheet Grid View ── */}
            {activeMediaTab === "photos" && galleryMode === "grid" && imagesList.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                {imagesList.map((img: string, idx: number) => (
                  <button
                    key={idx}
                    onClick={() => {
                      setActivePhotoIdx(idx);
                      setLightboxOpen(true);
                    }}
                    className="group relative aspect-[4/3] rounded-2xl overflow-hidden bg-[#090A0C] border border-white/10 hover:border-[#E6B566]/60 transition-all text-left cursor-pointer"
                  >
                    <img
                      src={img}
                      alt={`${project.title} plate ${idx + 1}`}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      onError={handleImgError}
                      loading="lazy"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent opacity-60 group-hover:opacity-90 transition-opacity" />
                    <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between">
                      <span className="px-2.5 py-1 rounded-full bg-black/70 backdrop-blur-md border border-white/15 text-[11px] font-mono text-[#E6B566]">
                        FIG. {formatIndex(idx)}
                      </span>
                      <span className="p-2 rounded-full bg-black/70 text-white opacity-0 group-hover:opacity-100 transition-opacity">
                        <Maximize2 size={14} />
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {/* ── Site Walkthrough Videos Tab ── */}
            {activeMediaTab === "videos" && videosList.length > 0 && (
              <div className="space-y-5">
                <div className="relative aspect-[16/9] max-h-[480px] w-full rounded-2xl sm:rounded-3xl overflow-hidden bg-black border border-white/15 shadow-xl">
                  <video
                    key={videosList[activeVideoIdx]}
                    controls
                    playsInline
                    className="w-full h-full object-contain bg-black"
                  >
                    <source src={videosList[activeVideoIdx]} type="video/mp4" />
                    Your browser does not support the video tag.
                  </video>
                </div>

                {videosList.length > 1 && (
                  <div className="flex flex-wrap gap-2.5">
                    {videosList.map((_v: string, idx: number) => {
                      const isActive = activeVideoIdx === idx;
                      return (
                        <button
                          key={idx}
                          onClick={() => setActiveVideoIdx(idx)}
                          className={`px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 border transition-all cursor-pointer ${
                            isActive
                              ? "bg-[#E6B566] text-[#111317] border-[#E6B566] shadow-sm"
                              : "bg-white/[0.05] text-gray-300 border-white/10 hover:bg-white/10 hover:text-white"
                          }`}
                        >
                          <Play size={13} fill={isActive ? "currentColor" : "none"} />
                          <span>Walkthrough {formatIndex(idx)}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* ══════════════════════════════════════════════════════════════
            LAYER 3: ARCHITECTURAL STORY, DELIVERABLES & STICKY DOSSIER
           ══════════════════════════════════════════════════════════════ */}
        <section className="relative py-16 sm:py-24 bg-[#FAF8F4]">
          <div className="max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 xl:gap-16 items-start">
              {/* Left Narrative Column (8 cols) */}
              <div className="lg:col-span-8 space-y-14">
                {/* 01 // Narrative */}
                <div>
                  <div className="flex items-center gap-3 mb-4">
                    <span className="text-[11px] font-mono font-bold tracking-[0.22em] text-[#8C6226] uppercase">
                      01 — Design Intent
                    </span>
                    <div className="h-px flex-1 bg-[#E5DEC9]" />
                  </div>
                  <h2 className="text-3xl sm:text-4xl font-serif text-[#0B1220] mb-6">
                    Architectural Story &amp; Execution Philosophy
                  </h2>
                  <div className="space-y-5 text-gray-700 text-base sm:text-lg leading-[1.85] font-normal">
                    <p className="first-letter:text-5xl first-letter:font-serif first-letter:font-bold first-letter:text-[#8C6226] first-letter:float-left first-letter:mr-3 first-letter:leading-[0.85] first-letter:mt-1">
                      {project.longDescription || project.description}
                    </p>
                  </div>
                </div>

                {/* 02 // Deliverables Grid */}
                {project.workScope && project.workScope.length > 0 && (
                  <div>
                    <div className="flex items-center gap-3 mb-4">
                      <span className="text-[11px] font-mono font-bold tracking-[0.22em] text-[#8C6226] uppercase">
                        02 — Scope of Work
                      </span>
                      <div className="h-px flex-1 bg-[#E5DEC9]" />
                    </div>
                    <h3 className="text-2xl sm:text-3xl font-serif text-[#0B1220] mb-6">
                      Key Deliverables &amp; Craftsmanship
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {project.workScope.map((scope: string, idx: number) => (
                        <div
                          key={idx}
                          className="group p-5 rounded-2xl bg-white border border-[#E7E0CF] hover:border-[#B08D57]/60 shadow-[0_8px_24px_-16px_rgba(11,18,32,0.12)] hover:shadow-[0_14px_30px_-14px_rgba(176,141,87,0.28)] transition-all duration-300 flex items-start gap-4"
                        >
                          <div className="w-10 h-10 rounded-xl bg-[#FAF5EC] border border-[#EADBC2] flex items-center justify-center text-xs font-mono font-bold text-[#8C6226] shrink-0 group-hover:bg-[#8C6226] group-hover:text-white transition-colors">
                            {formatIndex(idx)}
                          </div>
                          <div className="pt-1">
                            <span className="block text-sm sm:text-base font-medium text-[#0B1220] leading-snug">
                              {scope}
                            </span>
                            <span className="inline-flex items-center gap-1 text-[11px] text-gray-500 mt-1.5">
                              <CheckCircle2 size={12} className="text-[#B08D57]" />
                              Verified Studio Standard
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 03 // Client Outcome Callout */}
                {project.outcome && (
                  <div className="relative overflow-hidden rounded-3xl p-7 sm:p-9 bg-gradient-to-br from-[#F7EFE1] via-[#FBF7F0] to-white border border-[#E4D5B9] border-l-4 border-l-[#B08D57] shadow-[0_20px_45px_-22px_rgba(140,98,38,0.25)]">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.22em] text-[#8C6226] mb-3">
                      <Sparkles size={15} />
                      <span>03 — Execution Outcome</span>
                    </div>
                    <p className="text-lg sm:text-xl font-serif text-[#0B1220] leading-relaxed">
                      &ldquo;{project.outcome}&rdquo;
                    </p>
                  </div>
                )}

                {/* 04 // Project Client Review */}
                <div id="project-review">
                  <div className="flex items-center gap-3 mb-4">
                    <span className="text-[11px] font-mono font-bold tracking-[0.22em] text-[#8C6226] uppercase">
                      04 — Client Review
                    </span>
                    <div className="h-px flex-1 bg-[#E5DEC9]" />
                  </div>

                  {projectReview ? (
                    <div className="relative overflow-hidden rounded-3xl p-7 sm:p-9 bg-white border border-[#E5DEC9] shadow-[0_20px_45px_-22px_rgba(11,18,32,0.12)]">
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute top-5 right-7 text-[#E6B566]/15"
                      >
                        <Quote size={84} />
                      </div>

                      <div className="relative flex flex-wrap items-center justify-between gap-3 mb-5">
                        <div className="flex items-center gap-1" aria-label={`${projectReview.rating} out of 5 stars`}>
                          {Array.from({ length: 5 }).map((_, i) => (
                            <Star
                              key={i}
                              size={16}
                              className={
                                i < projectReview.rating
                                  ? "text-[#D9A243] fill-[#D9A243]"
                                  : "text-gray-300"
                              }
                            />
                          ))}
                          <span className="ml-2 text-xs font-mono font-bold text-[#8C6226]">
                            {projectReview.rating}.0 / 5.0
                          </span>
                        </div>

                        <span className="px-3 py-1 rounded-full bg-[#EAF2EC] border border-[#C2DEC9] text-[#2D5A3C] text-[10px] font-bold uppercase tracking-wider">
                          Verified Client Review
                        </span>
                      </div>

                      <blockquote className="relative text-lg sm:text-2xl font-serif italic text-[#0B1220] leading-relaxed mb-6">
                        &ldquo;{projectReview.quote}&rdquo;
                      </blockquote>

                      <div className="relative flex flex-wrap items-center justify-between gap-4 pt-5 border-t border-[#EFE9DA]">
                        <div className="flex items-center gap-3.5">
                          <img
                            src={projectReview.avatarUrl || ""}
                            alt={projectReview.author}
                            onError={(e) => handleAvatarError(e, projectReview.author, 96, 36)}
                            className="w-12 h-12 rounded-full object-cover border-2 border-[#EADBC2] bg-[#FAF5EC]"
                          />
                          <div>
                            <div className="text-sm sm:text-base font-bold text-[#0B1220]">
                              {projectReview.author}
                            </div>
                            <div className="text-xs text-gray-500">
                              {projectReview.role}
                              {projectReview.location ? ` · ${projectReview.location}` : ""}
                            </div>
                          </div>
                        </div>

                        {projectReview.date && (
                          <span className="text-xs font-mono text-gray-500">
                            Handover · {projectReview.date}
                          </span>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="relative overflow-hidden rounded-3xl p-7 sm:p-9 bg-white border border-[#E5DEC9] shadow-[0_20px_45px_-22px_rgba(11,18,32,0.12)]">
                      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                        <div className="flex items-center gap-1.5" aria-label="4.9 out of 5 studio client rating">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <Star key={i} size={15} className="text-[#D9A243] fill-[#D9A243]" />
                          ))}
                          <span className="ml-1.5 text-xs font-mono font-bold text-[#8C6226]">
                            4.9 ★ Studio Client Rating
                          </span>
                        </div>
                        <span className="px-3 py-1 rounded-full bg-[#FAF5EC] border border-[#EADBC2] text-[#8C6226] text-[10px] font-bold uppercase tracking-wider">
                          {project.completionDate ? `Delivered ${project.completionDate}` : "Completed Delivery"}
                        </span>
                      </div>

                      <h3 className="text-xl sm:text-2xl font-serif text-[#0B1220] mb-2">
                        Client Review &amp; Reference Verification
                      </h3>
                      <p className="text-sm sm:text-base text-gray-600 leading-relaxed mb-5">
                        A written testimonial for <span className="font-medium text-[#0B1220]">{project.title}</span> is not yet published online
                        {project.clientContact && project.clientContact !== "Available upon request"
                          ? ` — executed for ${project.clientContact} in ${project.location}.`
                          : ` in ${project.location}.`}{" "}
                        Direct client references and site-visit walkthroughs are available on request.
                      </p>

                      <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-[#EFE9DA]">
                        <a
                          href={`https://wa.me/918854883058?text=${encodeURIComponent(
                            `Hi Younick Design Studio, I'd like to request client feedback/reference or submit a review for "${project.title}".`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B1220] hover:bg-[#1E293B] text-white text-xs sm:text-sm font-semibold transition-all"
                        >
                          <MessageCircle size={15} />
                          <span>Request Reference or Submit Review</span>
                        </a>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Right Sticky Dossier Column (4 cols) */}
              <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-6">
                <div className="rounded-3xl bg-white border border-[#E5DEC9] shadow-[0_24px_55px_-20px_rgba(11,18,32,0.12)] overflow-hidden">
                  {/* Top Gold Architectural Rim */}
                  <div className="h-1.5 w-full bg-gradient-to-r from-[#E6B566] via-[#B08D57] to-[#8C6226]" />

                  <div className="p-6 sm:p-8 space-y-6">
                    <div className="pb-4 border-b border-[#EFE9DA] flex items-center justify-between">
                      <div>
                        <span className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#8C6226] font-bold block">
                          Project Dossier
                        </span>
                        <h3 className="text-2xl font-serif text-[#0B1220] mt-0.5">
                          Specifications
                        </h3>
                      </div>
                      <span className="px-2.5 py-1 rounded-md bg-[#FAF5EC] border border-[#EADBC2] text-[10px] font-mono font-semibold text-[#8C6226] uppercase">
                        Verified
                      </span>
                    </div>

                    <dl className="divide-y divide-[#F1ECE0] text-sm">
                      <div className="py-3 flex justify-between gap-4">
                        <dt className="text-gray-500 text-xs uppercase tracking-wider shrink-0">Project</dt>
                        <dd className="text-[#0B1220] font-medium text-right">{project.title}</dd>
                      </div>

                      <div className="py-3 flex justify-between gap-4">
                        <dt className="text-gray-500 text-xs uppercase tracking-wider shrink-0">Category</dt>
                        <dd className="text-[#8C6226] font-semibold text-right">{project.category}</dd>
                      </div>

                      <div className="py-3 flex justify-between gap-4">
                        <dt className="text-gray-500 text-xs uppercase tracking-wider shrink-0">Location</dt>
                        <dd className="text-[#0B1220] font-medium text-right">{project.location}</dd>
                      </div>

                      {project.area && (
                        <div className="py-3 flex justify-between gap-4">
                          <dt className="text-gray-500 text-xs uppercase tracking-wider shrink-0">Floor Area</dt>
                          <dd className="text-[#0B1220] font-medium font-mono-num text-right">{project.area}</dd>
                        </div>
                      )}

                      {project.budget && (
                        <div className="py-3 flex justify-between gap-4">
                          <dt className="text-gray-500 text-xs uppercase tracking-wider shrink-0">Budget</dt>
                          <dd className="text-[#0B1220] font-medium font-mono-num text-right">{project.budget}</dd>
                        </div>
                      )}

                      {project.completionDate && (
                        <div className="py-3 flex justify-between gap-4">
                          <dt className="text-gray-500 text-xs uppercase tracking-wider shrink-0">Handover</dt>
                          <dd className="text-[#0B1220] font-medium font-mono-num text-right">{project.completionDate}</dd>
                        </div>
                      )}

                      {project.clientContact && (
                        <div className="py-3 flex justify-between gap-4">
                          <dt className="text-gray-500 text-xs uppercase tracking-wider shrink-0">Client Ref</dt>
                          <dd className="text-[#0B1220] font-medium text-right">{project.clientContact}</dd>
                        </div>
                      )}
                    </dl>

                    {/* Conversion CTAs */}
                    <div className="pt-4 border-t border-[#EFE9DA] space-y-3">
                      <a
                        href={`https://wa.me/918854883058?text=${whatsappMessage}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl bg-[#25D366] hover:bg-[#1FB858] text-[#072613] font-bold text-sm shadow-sm transition-all"
                      >
                        <MessageCircle size={18} />
                        <span>Inquire on WhatsApp</span>
                      </a>

                      <Link
                        href="/contact"
                        className="w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl bg-[#0B1220] hover:bg-[#1E293B] text-white font-semibold text-sm shadow-sm transition-all"
                      >
                        <span>Schedule Design Consultation</span>
                        <ArrowRight size={15} />
                      </Link>
                    </div>
                  </div>
                </div>

                {/* Compact Related Projects Quick-Switch Card inside Sidebar */}
                {relatedProjects.length > 0 && (
                  <div className="mt-6 rounded-3xl bg-white border border-[#E5DEC9] shadow-[0_18px_40px_-20px_rgba(11,18,32,0.1)] p-6 space-y-4">
                    <div className="flex items-center justify-between pb-3 border-b border-[#EFE9DA]">
                      <div>
                        <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#8C6226] font-bold block">
                          Similar Works
                        </span>
                        <h3 className="text-lg font-serif text-[#0B1220]">
                          Related Projects
                        </h3>
                      </div>
                      <Link
                        href="/projects"
                        className="text-xs font-medium text-[#8C6226] hover:underline"
                      >
                        View All
                      </Link>
                    </div>

                    <div className="space-y-3">
                      {relatedProjects.map((rp) => (
                        <Link
                          key={rp.id}
                          href={`/projects/${rp.slug || rp.id}`}
                          className="group flex items-center gap-3.5 p-2 rounded-2xl hover:bg-[#FAF6EE] border border-transparent hover:border-[#EADBC2] transition-all"
                        >
                          <div className="w-16 h-14 rounded-xl overflow-hidden bg-gray-100 shrink-0 border border-[#E5DEC9]">
                            <img
                              src={rp.image || "/assets/Placeholder/placeholder.jpg"}
                              alt={rp.title}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              onError={handleImgError}
                              loading="lazy"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <span className="text-[10px] font-mono uppercase tracking-wider text-[#8C6226] block">
                              {rp.category}
                            </span>
                            <h4 className="text-sm font-serif font-semibold text-[#0B1220] truncate group-hover:text-[#8C6226] transition-colors">
                              {rp.title}
                            </h4>
                            <span className="text-xs text-gray-500 truncate block">
                              {rp.location}
                            </span>
                          </div>
                          <ArrowUpRight size={15} className="text-gray-400 group-hover:text-[#8C6226] shrink-0 transition-colors" />
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </aside>
            </div>
          </div>
        </section>

        {/* ══════════════════════════════════════════════════════════════
            LAYER 4: PREV / NEXT PROJECT NAVIGATION BAR
           ══════════════════════════════════════════════════════════════ */}
        {(prevProject || nextProject) && (
          <section className="bg-[#F3EDE2] border-y border-[#E3DAC8]">
            <div className="max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-10 grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-[#DFD5C0]">
              {prevProject && (
                <Link
                  href={`/projects/${prevProject.slug || prevProject.id}`}
                  className="group py-7 sm:pr-8 flex items-center justify-between gap-4 hover:opacity-85 transition-opacity"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <span className="w-10 h-10 rounded-full bg-white border border-[#DED4C0] flex items-center justify-center text-[#0B1220] group-hover:bg-[#0B1220] group-hover:text-white transition-colors shrink-0">
                      <ChevronLeft size={18} />
                    </span>
                    <div className="min-w-0">
                      <span className="block text-[10px] font-mono uppercase tracking-[0.2em] text-[#8C6226]">
                        Previous Project
                      </span>
                      <span className="block text-lg sm:text-xl font-serif text-[#0B1220] truncate group-hover:text-[#8C6226] transition-colors">
                        {prevProject.title}
                      </span>
                    </div>
                  </div>
                </Link>
              )}

              {nextProject && (
                <Link
                  href={`/projects/${nextProject.slug || nextProject.id}`}
                  className="group py-7 sm:pl-8 flex items-center justify-end gap-4 text-right hover:opacity-85 transition-opacity"
                >
                  <div className="min-w-0">
                    <span className="block text-[10px] font-mono uppercase tracking-[0.2em] text-[#8C6226]">
                      Next Project
                    </span>
                    <span className="block text-lg sm:text-xl font-serif text-[#0B1220] truncate group-hover:text-[#8C6226] transition-colors">
                      {nextProject.title}
                    </span>
                  </div>
                  <span className="w-10 h-10 rounded-full bg-white border border-[#DED4C0] flex items-center justify-center text-[#0B1220] group-hover:bg-[#0B1220] group-hover:text-white transition-colors shrink-0">
                    <ChevronRight size={18} />
                  </span>
                </Link>
              )}
            </div>
          </section>
        )}

        {/* ══════════════════════════════════════════════════════════════
            LAYER 5: RELATED SIGNATURE PROJECTS (OBSIDIAN SHOWCASE BAND)
           ══════════════════════════════════════════════════════════════ */}
        {relatedProjects.length > 0 && (
          <section id="related-projects" className="relative bg-[#111317] text-white py-16 sm:py-20">
            <div className="max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-10">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
                <div>
                  <span className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#E6B566] block mb-2">
                    Curated Portfolio
                  </span>
                  <h2 className="text-3xl sm:text-4xl font-serif text-white">
                    Related &amp; Similar Projects
                  </h2>
                  <p className="text-gray-400 text-sm mt-1.5">
                    Matched by discipline, spatial scope, and turnkey execution in Jaipur &amp; Rajasthan.
                  </p>
                </div>

                <Link
                  href="/projects"
                  className="inline-flex items-center gap-2 text-xs sm:text-sm font-mono uppercase tracking-widest text-[#E6B566] hover:text-white transition-colors self-start sm:self-auto"
                >
                  <span>View All Projects</span>
                  <ArrowUpRight size={16} />
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
                {relatedProjects.map((rp) => (
                  <Link
                    key={rp.id}
                    href={`/projects/${rp.slug || rp.id}`}
                    className="group flex flex-col bg-white/[0.04] rounded-2xl overflow-hidden border border-white/10 hover:border-[#E6B566]/55 hover:bg-white/[0.06] transition-all duration-300"
                  >
                    <div className="relative aspect-[4/3] overflow-hidden bg-black/50">
                      <img
                        src={rp.image || "/assets/Placeholder/placeholder.jpg"}
                        alt={`${rp.title} — ${rp.category} in ${rp.location}`}
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                        onError={handleImgError}
                        loading="lazy"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent opacity-80" />
                      <div className="absolute top-3.5 left-3.5">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${getCategoryStyles(
                            rp.category
                          )}`}
                        >
                          {rp.category}
                        </span>
                      </div>
                      <div className="absolute top-3.5 right-3.5 w-9 h-9 rounded-full bg-black/60 backdrop-blur-md border border-white/15 flex items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-opacity">
                        <ArrowUpRight size={16} />
                      </div>
                      {rp.budget && (
                        <div className="absolute bottom-3.5 left-3.5 px-2.5 py-1 rounded-md bg-black/70 backdrop-blur-md border border-white/10 text-[10px] font-mono text-[#E6B566]">
                          {rp.budget}
                        </div>
                      )}
                    </div>

                    <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-4">
                      <div>
                        <h3 className="text-xl font-serif text-white group-hover:text-[#E6B566] transition-colors mb-2">
                          {rp.title}
                        </h3>
                        {rp.description && (
                          <p className="text-gray-400 text-xs sm:text-sm line-clamp-2 leading-relaxed">
                            {rp.description}
                          </p>
                        )}
                      </div>

                      <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-1.5 text-gray-400 min-w-0">
                          <MapPin size={12} className="text-[#E6B566]/80 shrink-0" />
                          <span className="truncate">{rp.location}</span>
                        </div>
                        <span className="inline-flex items-center gap-1 text-[#E6B566] font-mono text-[11px] uppercase tracking-wider shrink-0 group-hover:translate-x-0.5 transition-transform">
                          Case Study <ArrowRight size={12} />
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}
      </article>

      {/* ══════════════════════════════════════════════════════════════
          FULLSCREEN LIGHTBOX MODAL WITH MINI FILMSTRIP
         ══════════════════════════════════════════════════════════════ */}
      <AnimatePresence>
        {lightboxOpen && imagesList.length > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[70] bg-black/95 backdrop-blur-md flex flex-col items-center justify-between p-4 sm:p-6"
            onClick={() => setLightboxOpen(false)}
          >
            {/* Lightbox Top Bar */}
            <div
              className="w-full max-w-6xl flex items-center justify-between text-white/80 text-xs"
              onClick={(e) => e.stopPropagation()}
            >
              <div>
                <span className="font-serif text-base sm:text-lg text-white">{project.title}</span>
                <span className="ml-3 font-mono text-[#E6B566]">
                  {formatIndex(activePhotoIdx)} / {formatIndex(imagesList.length - 1)}
                </span>
              </div>
              <button
                onClick={() => setLightboxOpen(false)}
                className="p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
                aria-label="Close fullscreen view"
              >
                <X size={20} />
              </button>
            </div>

            {/* Main Lightbox Image */}
            <div
              className="relative w-full max-w-6xl flex-1 min-h-0 flex items-center justify-center my-3"
              onClick={(e) => e.stopPropagation()}
            >
              <img
                src={imagesList[activePhotoIdx]}
                alt={`${project.title} photo ${activePhotoIdx + 1}`}
                className="max-w-full max-h-full object-contain rounded-xl shadow-2xl"
                onError={handleImgError}
              />

              {imagesList.length > 1 && (
                <>
                  <button
                    onClick={() =>
                      setActivePhotoIdx((prev) => (prev === 0 ? imagesList.length - 1 : prev - 1))
                    }
                    className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 p-3 rounded-full bg-black/70 hover:bg-[#E6B566] hover:text-[#111317] text-white border border-white/15 transition cursor-pointer"
                    aria-label="Previous photo"
                  >
                    <ChevronLeft size={22} />
                  </button>
                  <button
                    onClick={() =>
                      setActivePhotoIdx((prev) => (prev === imagesList.length - 1 ? 0 : prev + 1))
                    }
                    className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 p-3 rounded-full bg-black/70 hover:bg-[#E6B566] hover:text-[#111317] text-white border border-white/15 transition cursor-pointer"
                    aria-label="Next photo"
                  >
                    <ChevronRight size={22} />
                  </button>
                </>
              )}
            </div>

            {/* Lightbox Bottom Mini Filmstrip */}
            {imagesList.length > 1 && (
              <div
                className="flex gap-2 overflow-x-auto max-w-4xl py-1"
                onClick={(e) => e.stopPropagation()}
              >
                {imagesList.map((img: string, idx: number) => (
                  <button
                    key={idx}
                    onClick={() => setActivePhotoIdx(idx)}
                    className={`w-14 sm:w-16 aspect-[4/3] rounded-lg overflow-hidden shrink-0 border-2 transition cursor-pointer ${
                      activePhotoIdx === idx
                        ? "border-[#E6B566] opacity-100"
                        : "border-transparent opacity-45 hover:opacity-90"
                    }`}
                  >
                    <img src={img} alt="" className="w-full h-full object-cover" onError={handleImgError} />
                  </button>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default ProjectDetail;
