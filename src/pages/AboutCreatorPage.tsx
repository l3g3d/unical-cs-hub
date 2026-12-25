import React from 'react';
import {
  ArrowLeft,
  BookOpen,
  Code2,
  Compass,
  ExternalLink,
  GraduationCap,
  Layers,
  MessageCircle,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { PageHeroBanner } from '../components/ui/IosPrimitives';

interface Props {
  onBack?: () => void;
  onNavigate?: (tab: string) => void;
  standalone?: boolean;
}

const PROJECTS = [
  {
    index: '01',
    title: 'UNICAL CS HUB',
    subtitle: 'Departmental Academic Portal',
    description:
      'Built for 100 Level Computer Science students at the University of Calabar to organize lecture notes, assignments, weekly schedules, and departmental notices in one place.',
    tags: ['Web Platform', 'Student Portal', 'Active'],
    href: 'https://unicalcshub.netlify.app/',
    cta: 'Visit Live Portal',
  },
  {
    index: '02',
    title: 'Vendora',
    subtitle: 'Digital Commerce Application',
    description:
      'A web commerce project focused on clean product presentation and practical online storefront workflows.',
    tags: ['Web App', 'E-Commerce', 'Deployed'],
    href: 'https://vendora-p004.onrender.com/',
    cta: 'Open Vendora',
  },
  {
    index: '03',
    title: 'Digital Divine',
    subtitle: 'Digital Entrepreneurship & Affiliate Channel',
    description:
      'A digital marketing and affiliate entrepreneurship community sharing practical resources, online business lessons, and updates.',
    tags: ['Affiliate Marketing', 'Community', 'Telegram'],
    href: 'https://t.me/Digital_divine_1',
    cta: 'Join Telegram Channel',
  },
  {
    index: '04',
    title: 'Software Development',
    subtitle: 'Ongoing Engineering Practice',
    description:
      'Continuous hands-on practice building full-stack interfaces, backend integrations, and user-focused tools through real-world projects.',
    tags: ['Learning', 'Building', 'Improving'],
    href: '',
    cta: '',
  },
];

const FOCUS_AREAS = [
  {
    title: 'Affiliate Marketing',
    detail: 'Connecting digital products with audiences through clear communication and trust.',
  },
  {
    title: 'Digital Marketing',
    detail: 'Practical distribution strategies across social platforms and direct channels.',
  },
  {
    title: 'Software Development',
    detail: 'Designing and engineering reliable web applications at TS ACEDEMY and University of Calabar.',
  },
  {
    title: 'Learning by Building',
    detail: 'Turning concepts into working websites and tools step by step.',
  },
];

const CONTACT_LINKS = [
  {
    label: 'WhatsApp',
    detail: '+234 813 965 1907',
    href: 'https://wa.me/2348139651907',
  },
  {
    label: 'Telegram',
    detail: 'Digital Divine (@Digital_divine_1)',
    href: 'https://t.me/Digital_divine_1',
  },
  {
    label: 'Pinterest',
    detail: 'digital_divine_1',
    href: 'https://www.pinterest.com/digital_divine_1/',
  },
  {
    label: 'Selar',
    detail: 'Digital Affiliate Lab',
    href: 'https://selar.com/m/Digital-affiliate-lab1?affiliate=4329700367',
  },
];

export const AboutCreatorPage: React.FC<Props> = ({
  onBack,
  onNavigate,
  standalone = false,
}) => {
  return (
    <div
      className={
        standalone
          ? 'min-h-screen w-full overflow-x-clip bg-[#F2F2F7] dark:bg-navy-950 text-slate-900 dark:text-slate-100 py-6 sm:py-10 px-4 sm:px-6 lg:px-8'
          : 'space-y-6 max-w-6xl mx-auto animate-fade-in pb-10'
      }
    >
      <div className={standalone ? 'max-w-5xl mx-auto space-y-6 animate-fade-in' : 'space-y-6'}>
        {onBack && (
          <div>
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-royal-500 hover:text-royal-600 dark:hover:text-royal-400 transition shadow-xs"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>BACK TO HOMEPAGE</span>
            </button>
          </div>
        )}

        <PageHeroBanner
          badge={
            <>
              <Code2 className="w-3.5 h-3.5 text-royal-300" />
              <span>Founder & Developer • UNICAL CS HUB</span>
            </>
          }
          title="About the Creator"
          subtitle="LEGEND — Affiliate marketer, digital entrepreneur, and software development student building ideas into something real."
          rightSlot={
            onNavigate ? (
              <button
                type="button"
                onClick={() => onNavigate('dashboard')}
                className="w-full md:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-semibold transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Return to Dashboard</span>
              </button>
            ) : undefined
          }
        />

        {/* Identity & Introduction */}
        <section className="ios-surface p-5 sm:p-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                LEGEND
              </h2>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-royal-50 dark:bg-royal-950/60 border border-royal-200/80 dark:border-royal-800/60 text-[11px] font-semibold text-royal-700 dark:text-royal-300">
                <ShieldCheck className="w-3.5 h-3.5" />
                Founder, UNICAL CS HUB
              </span>
            </div>

            <p className="text-sm font-medium text-royal-700 dark:text-royal-300">
              Affiliate Marketer • Digital Entrepreneur • Software Development Student
            </p>

            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              I am a 100 Level Computer Science student at the University of Calabar and a Software Development student at TS ACEDEMY. My work sits at the intersection of digital entrepreneurship and practical software building — creating tools and digital initiatives that solve real problems for students and online audiences.
            </p>

            <div className="pt-2 border-t border-slate-100 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 italic">
                &ldquo;No inflated claims. Just real progress.&rdquo;
              </p>
              <div className="flex flex-wrap gap-2">
                <a
                  href="https://wa.me/2348139651907"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-royal-600 hover:bg-royal-500 text-white text-xs font-semibold transition"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Message on WhatsApp</span>
                </a>
                <a
                  href="https://t.me/Digital_divine_1"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold transition"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Telegram</span>
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Educational Background & Current Focus */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="ios-surface p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-royal-50 dark:bg-royal-950/60 text-royal-600 dark:text-royal-400 flex items-center justify-center border border-royal-200/70 dark:border-royal-800/60">
                <GraduationCap className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  Educational Background
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Academic & technical training timeline
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-white/10">
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  University of Calabar
                </div>
                <div className="text-xs text-royal-600 dark:text-royal-400 font-medium mt-0.5">
                  Computer Science • 100 Level
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Core undergraduate foundations in computing, programming logic, mathematics, and academic software systems.
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-white/10">
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  TS ACEDEMY
                </div>
                <div className="text-xs text-royal-600 dark:text-royal-400 font-medium mt-0.5">
                  Software Development Track
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Focused practical training in software engineering, modern web interfaces, and application building.
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-white/10">
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  FAANSS SCHOOL
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Secondary Education
                </div>
              </div>
            </div>
          </section>

          <section className="ios-surface p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-royal-50 dark:bg-royal-950/60 text-royal-600 dark:text-royal-400 flex items-center justify-center border border-royal-200/70 dark:border-royal-800/60">
                <Compass className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  Skills & Current Focus
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Core areas of active work and study
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {FOCUS_AREAS.map((area) => (
                <div
                  key={area.title}
                  className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-white/10 space-y-1"
                >
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    {area.title}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    {area.detail}
                  </p>
                </div>
              ))}
            </div>

            {/* Affiliate Resource Highlight */}
            <div className="p-4 rounded-2xl bg-navy-900 text-white border border-navy-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-royal-300">
                  Featured Digital Resource
                </div>
                <div className="text-sm font-bold mt-0.5">Digital Affiliate Lab</div>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  Structured guide on affiliate marketing and digital entrepreneurship.
                </p>
              </div>
              <a
                href="https://selar.com/m/Digital-affiliate-lab1?affiliate=4329700367"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-royal-600 hover:bg-royal-500 text-white text-xs font-semibold transition flex-shrink-0"
              >
                <span>Open on Selar</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </section>
        </div>

        {/* Projects & Experience */}
        <section className="ios-surface p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-royal-50 dark:bg-royal-950/60 text-royal-600 dark:text-royal-400 flex items-center justify-center border border-royal-200/70 dark:border-royal-800/60">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                Projects & Initiatives
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Real platforms and ongoing builds
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {PROJECTS.map((project) => (
              <div
                key={project.index}
                className="h-full p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-white/10 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono font-bold text-royal-600 dark:text-royal-400">
                      {project.index}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {project.tags.map((tag) => (
                        <span
                          key={tag}
                          className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-white/10 text-[10px] font-medium text-slate-600 dark:text-slate-300"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div>
                    <h4 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                      {project.title}
                    </h4>
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {project.subtitle}
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {project.description}
                  </p>
                </div>

                {project.href && (
                  <div>
                    <a
                      href={project.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-royal-600 dark:text-royal-400 hover:underline"
                    >
                      <span>{project.cta}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Contact & Links */}
        <section className="ios-surface p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-royal-50 dark:bg-royal-950/60 text-royal-600 dark:text-royal-400 flex items-center justify-center border border-royal-200/70 dark:border-royal-800/60">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                Connect & Channels
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Direct social and platform links
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {CONTACT_LINKS.map((item) => (
              <a
                key={item.label}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-white/10 hover:border-royal-500/60 transition flex items-center justify-between gap-2 group"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-royal-600 dark:group-hover:text-royal-400 transition">
                    {item.label}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {item.detail}
                  </div>
                </div>
                <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-royal-500 flex-shrink-0" />
              </a>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
