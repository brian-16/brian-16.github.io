/**
 * ✏️ Site content lives here: hero text, portrait and contact links.
 * Projects live in src/data/projects.ts.
 */

export const site = {
  name: 'Brian Nguyen',
  logo: 'BRIAN_NGUYEN',
  /** Shown under your name in the hero. */
  headline: 'Computer Science student at CSUF',
  tagline: 'I build search agents, clean software architecture and interactive canvas games.',
  focus: ['AI / search', 'Software architecture', 'Canvas & game dev'],

  /**
   * Put your photo at public/me.jpg (square works best). Falls back to a pixel placeholder if missing.
   * BASE_URL keeps the path working when the built site is served from a sub-folder.
   */
  avatarSrc: `${import.meta.env.BASE_URL}me.jpg`,
  avatarAlt: 'Portrait of Brian Nguyen',

  /** Static resume: put the file at public/resume.pdf. The Resume section shows an empty state until it exists. */
  resumeSrc: `${import.meta.env.BASE_URL}resume.pdf`,
  /** Suggested filename when someone clicks Download. */
  resumeFilename: 'Brian_Nguyen_Resume.pdf',

  contact: {
    blurb: 'Open to software engineering internships and full-time roles. Email is the fastest way to reach me.',
    email: 'brian.nguyyen@gmail.com',
    github: 'https://github.com/brian-16',
    linkedin: 'https://www.linkedin.com/in/brian-nguyen-92314032b/',
  },
};
