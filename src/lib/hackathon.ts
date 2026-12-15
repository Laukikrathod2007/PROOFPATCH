export interface CountdownParts {
  days: string;
  hours: string;
  minutes: string;
  seconds: string;
  totalMs: number;
  isExpired: boolean;
}

export interface NiceListItem {
  id: 'built-on-archil' | 'public-github' | 'public-youtube' | 'post-on-x';
  number: number;
  title: string;
  description: string;
}

export interface EligibilitySummary {
  completedCount: number;
  totalCount: number;
  isEligible: boolean;
  statusLabel: string;
}

export interface EntrySubmissionInput {
  projectTitle: string;
  githubUrl: string;
  youtubeUrl: string;
  archilFeature: string;
}

export interface EntryValidationResult {
  valid: boolean;
  errors: Partial<Record<keyof EntrySubmissionInput, string>>;
  postText: string;
  intentUrl: string;
}

export interface JoinFormInput {
  name: string;
  email: string;
  agentIdea: string;
}

export interface JoinValidationResult {
  valid: boolean;
  errors: Partial<Record<keyof JoinFormInput, string>>;
}

export interface PrizeTier {
  id: string;
  recipientLabel: string;
  prizeTitle: string;
  winnerCount: number;
  category: 'hardware' | 'credits';
  summary: string;
  detail: string;
  imagePath?: string;
  imageAlt?: string;
}

export interface TimelineMilestone {
  date: string;
  title: string;
  description: string;
  isDeadline?: boolean;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export const HACKATHON_DEADLINE_ISO = '2026-12-14T23:59:59-08:00';

export const NICE_LIST_ITEMS: NiceListItem[] = [
  {
    id: 'built-on-archil',
    number: 1,
    title: 'Built on Archil',
    description:
      'Your project has to use Archil. Disks, sandboxes, tool calls: any part of the platform counts. Joining gets you credits to build with.',
  },
  {
    id: 'public-github',
    number: 2,
    title: 'A public GitHub repo',
    description:
      'Your code, open for anyone to read, with a README that says what it does and how to run it.',
  },
  {
    id: 'public-youtube',
    number: 3,
    title: 'A public YouTube video',
    description:
      'A short demo of it working. Unlisted is fine, as long as anyone with the link can watch.',
  },
  {
    id: 'post-on-x',
    number: 4,
    title: 'A post about it on X',
    description:
      'Link the repo and the video, tag @archildata and add #ArchilHolidayHack. Your post is your entry.',
  },
];

export const PRIZE_TIERS: PrizeTier[] = [
  {
    id: 'grand-winner',
    recipientLabel: 'to: the winner ★',
    prizeTitle: '1 Mac mini',
    winnerCount: 1,
    category: 'hardware',
    summary: 'Run your agents locally on dedicated Apple silicon.',
    detail: 'Awarded to the top overall agent that demonstrates real, autonomous work built on Archil.',
    imagePath: '/src/assets/images/prize_mac_mini_1797274425296.jpg',
    imageAlt: 'Silver aluminum mini desktop workstation beside kraft holiday wrapping',
  },
  {
    id: 'next-three',
    recipientLabel: 'to: the next 3×3',
    prizeTitle: '3 pairs of headphones',
    winnerCount: 3,
    category: 'hardware',
    summary: 'Studio wireless headphones for quiet winter build sessions.',
    detail: 'Awarded to 3 standout runners-up shipping clever sandbox, disk, or tool-call agent workflows.',
    imagePath: '/src/assets/images/prize_studio_headphones_1797274425214.jpg',
    imageAlt: 'Matte charcoal studio wireless headphones on pale limestone',
  },
  {
    id: 'next-five',
    recipientLabel: 'to: the next 5×5',
    prizeTitle: '$10,000 in credits',
    winnerCount: 5,
    category: 'credits',
    summary: '$2,000 in Archil platform credits for each of the next 5 builders.',
    detail: 'Keep your persistent disks, ephemeral sandboxes, and production agents running well into the new year.',
  },
];

export const TIMELINE_MILESTONES: TimelineMilestone[] = [
  {
    date: 'Dec 3',
    title: 'Hacking opens',
    description: 'Start whenever you like, from wherever you are.',
  },
  {
    date: 'Dec 14',
    title: 'Submissions close',
    description: 'Your post needs to be live on X by 11:59pm PT.',
    isDeadline: true,
  },
  {
    date: 'Dec 22',
    title: 'Winners announced',
    description: 'We reply to the winning posts and share them from @archildata.',
  },
];

export const ELF_FAQ_ITEMS: FaqItem[] = [
  {
    id: 'sign-up',
    question: 'How do I sign up?',
    answer:
      'Click "Join & get $100" anywhere on this page to register your email and receive your $100 starter credit grant on Archil. Your X post linking your GitHub repo and YouTube demo is your official submission.',
  },
  {
    id: 'who-can-enter',
    question: 'Who can enter?',
    answer:
      'Anyone anywhere in the world who builds software and wants to ship a working agent. The hackathon is 100% virtual and completely free to enter.',
  },
  {
    id: 'team',
    question: 'Can I work with a team?',
    answer:
      'Yes, you can hack solo or with a small team. Just note that physical hardware prizes (the Mac mini and headphones) ship as one unit per winning entry, while Archil credits can be applied to your shared team workspace.',
  },
  {
    id: 'odds',
    question: 'What are my odds?',
    answer:
      'There are 9 winning slots across 12 days of hacking: 1 grand prize Mac mini, 3 pairs of studio headphones, and 5 credit grants totaling $10,000. Shipping a clear, working demo video puts you ahead of most submissions.',
  },
  {
    id: 'archil-required',
    question: 'Do I have to use Archil?',
    answer:
      'Yes. Your agent needs to use Archil in a meaningful way—whether that is persistent disks for agent memory, isolated sandboxes for code execution, or Archil tool calls.',
  },
  {
    id: 'cost',
    question: 'Does it cost anything?',
    answer:
      'No. Entry is free, and every participant who joins receives $100 in Archil starter credits to cover compute, disks, and sandboxes during the break.',
  },
  {
    id: 'what-to-build',
    question: 'What should I build?',
    answer:
      'Build an agent that does real work: automated repo maintenance, stateful research pipelines, CI triage bots, data reconciliation workflows, or multi-step sandboxed builders. Use the Deep Research workspace below to explore high-impact agent ideas.',
  },
  {
    id: 'prior-work',
    question: 'Can I submit something I started before the hackathon?',
    answer:
      'You can build on open-source libraries or earlier prototypes, provided the Archil integration, meaningful new agent capabilities, README, and demo video are created and shipped for this hackathon window.',
  },
  {
    id: 'judging',
    question: 'How are winners picked?',
    answer:
      'The Archil engineering team reviews every valid #ArchilHolidayHack post on X for real-world utility, technical craft, creative use of Archil primitives, and clarity of the live demo.',
  },
];

function padTwo(value: number): string {
  return String(Math.max(0, Math.floor(value))).padStart(2, '0');
}

export function calculateCountdown(nowMs: number, deadlineMs: number): CountdownParts {
  const diff = deadlineMs - nowMs;
  if (diff <= 0) {
    return {
      days: '00',
      hours: '00',
      minutes: '00',
      seconds: '00',
      totalMs: 0,
      isExpired: true,
    };
  }

  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return {
    days: padTwo(days),
    hours: padTwo(hours),
    minutes: padTwo(minutes),
    seconds: padTwo(seconds),
    totalMs: diff,
    isExpired: false,
  };
}

export function evaluateEligibility(checkedIds: string[]): EligibilitySummary {
  const validSet = new Set(NICE_LIST_ITEMS.map((item) => item.id));
  const uniqueChecked = new Set(checkedIds.filter((id) => validSet.has(id as NiceListItem['id'])));
  const completedCount = uniqueChecked.size;
  const totalCount = NICE_LIST_ITEMS.length;
  const isEligible = completedCount === totalCount;

  return {
    completedCount,
    totalCount,
    isEligible,
    statusLabel: isEligible ? 'ELIGIBLE' : `${completedCount} of ${totalCount} ready`,
  };
}

export function isValidGithubRepoUrl(raw: string): boolean {
  try {
    const url = new URL(raw.trim());
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return false;
    if (url.hostname !== 'github.com' && url.hostname !== 'www.github.com') return false;
    const segments = url.pathname.split('/').filter(Boolean);
    return segments.length >= 2;
  } catch {
    return false;
  }
}

export function isValidYoutubeUrl(raw: string): boolean {
  try {
    const url = new URL(raw.trim());
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return false;
    const host = url.hostname.toLowerCase();
    if (host === 'youtu.be') {
      return url.pathname.split('/').filter(Boolean).length >= 1;
    }
    if (host === 'youtube.com' || host === 'www.youtube.com' || host === 'm.youtube.com') {
      return (
        Boolean(url.searchParams.get('v')) ||
        url.pathname.startsWith('/shorts/') ||
        url.pathname.startsWith('/watch')
      );
    }
    return false;
  } catch {
    return false;
  }
}

export function validateEntrySubmission(input: EntrySubmissionInput): EntryValidationResult {
  const errors: Partial<Record<keyof EntrySubmissionInput, string>> = {};
  const projectTitle = input.projectTitle.trim();
  const githubUrl = input.githubUrl.trim();
  const youtubeUrl = input.youtubeUrl.trim();
  const archilFeature = input.archilFeature.trim();

  if (projectTitle.length < 3) {
    errors.projectTitle = 'Enter a project name (at least 3 characters).';
  }
  if (!isValidGithubRepoUrl(githubUrl)) {
    errors.githubUrl = 'Enter a valid public GitHub repository URL (e.g. https://github.com/you/agent).';
  }
  if (!isValidYoutubeUrl(youtubeUrl)) {
    errors.youtubeUrl = 'Enter a valid public or unlisted YouTube demo URL.';
  }
  if (archilFeature.length < 2) {
    errors.archilFeature = 'Specify how your agent uses Archil (disks, sandboxes, or tool calls).';
  }

  const safeTitle = projectTitle || 'My Archil Agent';
  const safeArchil = archilFeature || 'Archil sandboxes & disks';
  const safeRepo = githubUrl || 'https://github.com/your-handle/your-agent';
  const safeVideo = youtubeUrl || 'https://youtu.be/your-demo';

  const postText = `Built ${safeTitle} using ${safeArchil} for the @archildata Holiday Hackathon!

Repo: ${safeRepo}
Demo: ${safeVideo}

#ArchilHolidayHack`;

  const intentUrl = `https://x.com/intent/tweet?text=${encodeURIComponent(postText)}`;

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    postText,
    intentUrl,
  };
}

export function validateJoinForm(input: JoinFormInput): JoinValidationResult {
  const errors: Partial<Record<keyof JoinFormInput, string>> = {};
  const name = input.name.trim();
  const email = input.email.trim();
  const agentIdea = input.agentIdea.trim();

  if (name.length < 2) {
    errors.name = 'Please enter your name.';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Please enter a valid email address.';
  }
  if (agentIdea.length < 8) {
    errors.agentIdea = 'Tell us briefly what real work your agent will do (at least 8 characters).';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
