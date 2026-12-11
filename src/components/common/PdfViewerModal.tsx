import React, { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { CourseNote } from '../../types';
import { ApiSync } from '../../lib/apiSync';
import {
  X,
  Download,
  FileText,
  ExternalLink,
  BookOpen,
  ZoomIn,
  ZoomOut,
  ChevronLeft,
  ChevronRight,
  Loader2,
  AlertCircle,
} from 'lucide-react';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface Props {
  note: CourseNote | null;
  isOpen: boolean;
  onClose: () => void;
  canAccess: boolean;
  onTriggerPayment?: () => void;
}

export const PdfViewerModal: React.FC<Props> = ({
  note,
  isOpen,
  onClose,
  canAccess,
  onTriggerPayment,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const pageRefs = useRef<Record<number, HTMLCanvasElement | null>>({});

  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [loadingDoc, setLoadingDoc] = useState(false);
  const [viewerMode, setViewerMode] = useState<'pdf' | 'image' | 'fallback'>('pdf');
  const [loadError, setLoadError] = useState<string | null>(null);

  const authorizedUrl = note ? ApiSync.getAuthorizedFileUrl(note.fileUrl) : '';

  useEffect(() => {
    if (!isOpen || !note || !canAccess || !authorizedUrl) {
      setPdfDoc(null);
      setNumPages(0);
      setCurrentPage(1);
      setLoadError(null);
      return;
    }

    let cancelled = false;
    let loadedTask: pdfjsLib.PDFDocumentLoadingTask | null = null;

    const loadDocument = async () => {
      setLoadingDoc(true);
      setLoadError(null);
      setPdfDoc(null);
      setNumPages(0);
      setCurrentPage(1);
      setZoom(1);

      const lowerName = (note.fileName || '').toLowerCase();
      if (/\.(png|jpe?g|webp|gif)$/i.test(lowerName)) {
        setViewerMode('image');
        setLoadingDoc(false);
        return;
      }

      try {
        const res = await fetch(authorizedUrl);
        if (!res.ok) {
          throw new Error(`Could not load document (HTTP ${res.status}).`);
        }
        const contentType = (res.headers.get('content-type') || '').toLowerCase();
        if (contentType.startsWith('image/')) {
          if (!cancelled) {
            setViewerMode('image');
            setLoadingDoc(false);
          }
          return;
        }

        const buffer = await res.arrayBuffer();
        const bytes = new Uint8Array(buffer.slice(0, 5));
        const headerStr = String.fromCharCode(...bytes);
        const looksLikePdf = contentType.includes('pdf') || lowerName.endsWith('.pdf') || headerStr === '%PDF-';

        if (!looksLikePdf) {
          if (!cancelled) {
            setViewerMode('fallback');
            setLoadingDoc(false);
          }
          return;
        }

        loadedTask = pdfjsLib.getDocument({ data: buffer });
        const doc = await loadedTask.promise;
        if (cancelled) {
          loadedTask.destroy();
          return;
        }
        setViewerMode('pdf');
        setPdfDoc(doc);
        setNumPages(doc.numPages);
      } catch (err: any) {
        if (!cancelled) {
          setViewerMode('fallback');
          setLoadError(err?.message || 'Inline renderer unavailable for this file; showing fallback viewer.');
        }
      } finally {
        if (!cancelled) setLoadingDoc(false);
      }
    };

    loadDocument();

    return () => {
      cancelled = true;
      if (loadedTask) {
        try {
          loadedTask.destroy();
        } catch {}
      }
    };
  }, [isOpen, note?.id, authorizedUrl, canAccess]);

  // Render PDF pages onto canvases whenever pdfDoc or zoom changes
  useEffect(() => {
    if (!pdfDoc || viewerMode !== 'pdf' || numPages === 0) return;
    let cancelled = false;
    const renderTasks: pdfjsLib.RenderTask[] = [];

    const renderAllPages = async () => {
      const containerWidth = scrollContainerRef.current?.clientWidth
        ? Math.max(260, scrollContainerRef.current.clientWidth - 32)
        : 760;

      for (let pageNum = 1; pageNum <= numPages; pageNum++) {
        if (cancelled) return;
        const canvas = pageRefs.current[pageNum];
        if (!canvas) continue;

        try {
          const page = await pdfDoc.getPage(pageNum);
          if (cancelled) return;

          const baseViewport = page.getViewport({ scale: 1 });
          const fitScale = Math.min(1.4, containerWidth / baseViewport.width);
          const effectiveScale = Math.max(0.5, fitScale * zoom);
          const viewport = page.getViewport({ scale: effectiveScale });
          const dpr = Math.min(window.devicePixelRatio || 1, 2);

          canvas.width = Math.floor(viewport.width * dpr);
          canvas.height = Math.floor(viewport.height * dpr);
          canvas.style.width = `${Math.floor(viewport.width)}px`;
          canvas.style.height = `${Math.floor(viewport.height)}px`;

          const ctx = canvas.getContext('2d');
          if (!ctx) continue;
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

          const task = page.render({ canvas, canvasContext: ctx, viewport });
          renderTasks.push(task);
          await task.promise;
        } catch {
          // Ignore cancelled render tasks during rapid zoom changes
        }
      }
    };

    renderAllPages();

    return () => {
      cancelled = true;
      for (const task of renderTasks) {
        try {
          task.cancel();
        } catch {}
      }
    };
  }, [pdfDoc, numPages, zoom, viewerMode]);

  const jumpToPage = (targetPage: number) => {
    const clamped = Math.max(1, Math.min(numPages, targetPage));
    setCurrentPage(clamped);
    const canvas = pageRefs.current[clamped];
    if (canvas) {
      canvas.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleContainerScroll = () => {
    const container = scrollContainerRef.current;
    if (!container || numPages === 0) return;
    const containerTop = container.getBoundingClientRect().top;
    let closestPage = 1;
    let smallestDelta = Infinity;
    for (let i = 1; i <= numPages; i++) {
      const el = pageRefs.current[i];
      if (!el) continue;
      const delta = Math.abs(el.getBoundingClientRect().top - containerTop - 24);
      if (delta < smallestDelta) {
        smallestDelta = delta;
        closestPage = i;
      }
    }
    setCurrentPage(closestPage);
  };

  if (!isOpen || !note) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-5 bg-navy-950/75 backdrop-blur-md animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white dark:bg-slate-900 rounded-t-[28px] sm:rounded-[28px] shadow-2xl w-full max-w-5xl h-[94dvh] sm:h-[92vh] flex flex-col overflow-hidden border border-black/10 dark:border-white/10">
        {/* Header */}
        <div className="bg-navy-900 dark:bg-navy-950 text-white px-4 sm:px-5 py-3.5 flex items-center justify-between gap-2 border-b border-white/10">
          <div className="flex items-center gap-3 min-w-0 flex-1 overflow-hidden">
            <div className="w-10 h-10 rounded-2xl bg-royal-600/30 border border-royal-400/30 flex items-center justify-center text-royal-300 flex-shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1 overflow-hidden">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-royal-300 bg-white/10 px-2 py-0.5 rounded-lg">
                  {note.courseCode}
                </span>
                <span className="text-xs text-slate-300">Lecture {note.lectureNumber}</span>
              </div>
              <h3 className="text-sm sm:text-base font-bold text-white truncate">
                {note.topic}
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            {canAccess && authorizedUrl && (
              <a
                href={authorizedUrl}
                download={note.fileName}
                target="_blank"
                rel="noreferrer"
                className="hidden sm:inline-flex min-h-[38px] items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-royal-600 hover:bg-royal-500 text-white text-xs font-semibold transition ios-press"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download</span>
              </a>
            )}
            <button
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-white/10 text-slate-200 hover:text-white hover:bg-white/20 flex items-center justify-center transition"
              aria-label="Close PDF Viewer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 bg-slate-100 dark:bg-slate-950 relative overflow-hidden flex flex-col">
          {canAccess ? (
            authorizedUrl ? (
              <div className="w-full h-full flex flex-col overflow-hidden">
                {/* Viewer Controls Toolbar */}
                <div className="bg-white/95 dark:bg-slate-900/95 border-b border-slate-200 dark:border-white/10 px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700 dark:text-slate-300">
                  <span className="font-medium truncate max-w-[200px] sm:max-w-xs">
                    {note.fileName} ({note.fileSize})
                  </span>

                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    {viewerMode === 'pdf' && numPages > 0 && (
                      <div className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-800 rounded-xl px-1.5 py-1 border border-slate-200/70 dark:border-white/10">
                        <button
                          type="button"
                          disabled={currentPage <= 1}
                          onClick={() => jumpToPage(currentPage - 1)}
                          className="p-1 rounded-lg hover:bg-white dark:hover:bg-slate-700 disabled:opacity-40"
                          title="Previous page"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-1.5 font-mono text-[11px] font-semibold whitespace-nowrap">
                          {currentPage} / {numPages}
                        </span>
                        <button
                          type="button"
                          disabled={currentPage >= numPages}
                          onClick={() => jumpToPage(currentPage + 1)}
                          className="p-1 rounded-lg hover:bg-white dark:hover:bg-slate-700 disabled:opacity-40"
                          title="Next page"
                        >
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    {(viewerMode === 'pdf' || viewerMode === 'image') && (
                      <div className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-800 rounded-xl px-1.5 py-1 border border-slate-200/70 dark:border-white/10">
                        <button
                          type="button"
                          disabled={zoom <= 0.6}
                          onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))))}
                          className="p-1 rounded-lg hover:bg-white dark:hover:bg-slate-700 disabled:opacity-40"
                          title="Zoom out"
                        >
                          <ZoomOut className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setZoom(1)}
                          className="px-1.5 font-mono text-[11px] font-semibold"
                          title="Reset zoom"
                        >
                          {Math.round(zoom * 100)}%
                        </button>
                        <button
                          type="button"
                          disabled={zoom >= 2.2}
                          onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
                          className="p-1 rounded-lg hover:bg-white dark:hover:bg-slate-700 disabled:opacity-40"
                          title="Zoom in"
                        >
                          <ZoomIn className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    <a
                      href={authorizedUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-royal-50 dark:bg-royal-950/60 border border-royal-200 dark:border-royal-800/60 text-royal-700 dark:text-royal-300 font-semibold hover:bg-royal-100 dark:hover:bg-royal-900/60 transition flex-shrink-0"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Open in New Tab</span>
                    </a>
                  </div>
                </div>

                {/* Scrollable Document Viewport */}
                <div
                  ref={scrollContainerRef}
                  onScroll={handleContainerScroll}
                  className="flex-1 w-full overflow-y-auto overflow-x-auto bg-slate-200/90 dark:bg-slate-950 p-3 sm:p-5"
                >
                  {loadingDoc ? (
                    <div className="h-full flex flex-col items-center justify-center text-slate-600 dark:text-slate-300 gap-3 py-16">
                      <Loader2 className="w-7 h-7 animate-spin text-royal-600" />
                      <span className="text-xs font-medium">Loading document pages…</span>
                    </div>
                  ) : viewerMode === 'pdf' && numPages > 0 ? (
                    <div className="flex flex-col items-center gap-4 min-w-fit mx-auto">
                      {Array.from({ length: numPages }, (_, idx) => {
                        const pageNum = idx + 1;
                        return (
                          <div key={pageNum} className="shadow-md bg-white rounded-lg overflow-hidden">
                            <canvas
                              ref={(el) => {
                                pageRefs.current[pageNum] = el;
                              }}
                              className="block"
                            />
                          </div>
                        );
                      })}
                    </div>
                  ) : viewerMode === 'image' ? (
                    <div className="flex justify-center">
                      <img
                        src={authorizedUrl}
                        alt={note.topic}
                        style={{ transform: `scale(${zoom})`, transformOrigin: 'top center' }}
                        className="max-w-full rounded-xl shadow-md transition-transform"
                      />
                    </div>
                  ) : (
                    <div className="w-full h-full flex flex-col gap-3 min-h-[420px]">
                      {loadError && (
                        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-200 text-xs flex flex-wrap items-center justify-between gap-2">
                          <span className="flex items-center gap-2">
                            <AlertCircle className="w-4 h-4 flex-shrink-0" />
                            <span>{loadError}</span>
                          </span>
                          <a
                            href={authorizedUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="font-bold underline"
                          >
                            Open in New Tab
                          </a>
                        </div>
                      )}
                      <iframe
                        src={`${authorizedUrl}#toolbar=1&navpanes=0`}
                        title={note.topic}
                        className="w-full flex-1 min-h-[380px] rounded-xl bg-white border border-slate-200 dark:border-white/10"
                      />
                    </div>
                  )}
                </div>

                <div className="p-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-white/10 sm:hidden flex items-center justify-between gap-2">
                  <a
                    href={authorizedUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="min-h-[40px] flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>New Tab</span>
                  </a>
                  <a
                    href={authorizedUrl}
                    download={note.fileName}
                    className="min-h-[40px] flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-royal-600 text-white text-xs font-semibold ios-press"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </a>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center max-w-md mx-auto">
                <FileText className="w-10 h-10 text-slate-400 mb-3" />
                <h4 className="text-base font-bold text-slate-800 dark:text-white mb-1">
                  Attachment Unavailable
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  This lecture record has no attached file URL stored yet.
                </p>
              </div>
            )
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center max-w-md mx-auto">
              <div className="w-16 h-16 rounded-2xl bg-amber-100 dark:bg-amber-950/60 border border-amber-300/70 dark:border-amber-800/50 flex items-center justify-center text-amber-700 dark:text-amber-300 mb-4 shadow-sm">
                <BookOpen className="w-8 h-8" />
              </div>
              <h4 className="text-xl font-bold text-slate-900 dark:text-white mb-2">Lecture Notes Locked</h4>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mb-6 leading-relaxed">
                Complete access to all 7 course lecture notes, past questions, and lab manuals requires an approved one-time ₦1,000 departmental dues payment.
              </p>
              <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-white/10 w-full mb-6 text-left shadow-sm">
                <div className="text-[11px] text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1 font-semibold">
                  Payment Details
                </div>
                <div className="text-sm font-bold text-slate-900 dark:text-white">OPay: 08139651907</div>
                <div className="text-xs text-slate-600 dark:text-slate-400">Divine Christopher Inyang</div>
              </div>
              <div className="flex flex-col sm:flex-row gap-3 w-full">
                {onTriggerPayment && (
                  <button
                    onClick={() => {
                      onClose();
                      onTriggerPayment();
                    }}
                    className="flex-1 min-h-[44px] bg-royal-600 hover:bg-royal-500 text-white font-semibold py-2.5 px-4 rounded-2xl text-sm transition shadow-sm ios-press"
                  >
                    Pay / Submit Reference (₦1,000)
                  </button>
                )}
                <button
                  onClick={onClose}
                  className="min-h-[44px] bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold py-2.5 px-4 rounded-2xl text-sm transition ios-press"
                >
                  Close
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
