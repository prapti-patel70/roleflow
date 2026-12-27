import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

const SITE = 'https://roleflow-kappa.vercel.app'

const PAGES = {
  '/': {
    title: 'Roleflow — AI career companion for resume feedback and job matches',
    description: 'Roleflow is an AI career companion that reads your resume, explains your rejections, and helps you find the roles that fit.',
  },
  '/about': {
    title: 'About Roleflow',
    description: 'Roleflow is a career companion. Upload a PDF resume, then use job matches, interview practice, rejection autopsy and a dream-job roadmap built around that resume.',
  },
  '/contact': {
    title: 'Contact Roleflow',
    description: 'Roleflow was built by Prapti Patel. Use the GitHub repository prapti-patel70/roleflow for project contact.',
  },
  '/privacy': {
    title: 'Privacy | Roleflow',
    description: 'How Roleflow stores resume text in this browser, and on the backend if you are signed in.',
  },
  '/terms': {
    title: 'Terms | Roleflow',
    description: 'Roleflow gives practice feedback and job suggestions. It is not a hiring decision, and job links go to the original listing.',
  },
  '/upload': {
    title: 'Upload your resume | Roleflow',
    description: 'Drop your PDF and Roleflow reads it in full, line by line, skill by skill. Everything after this is built around what it finds.',
  },
  '/jobs': {
    title: 'Job matches | Roleflow',
    description: 'Roleflow scores real open roles against your resume and shows the reason behind every score.',
  },
  '/interview': {
    title: 'Interview practice | Roleflow',
    description: 'Answer real interview questions out loud and get honest feedback on what you actually said.',
  },
  '/rejection': {
    title: 'Rejection autopsy | Roleflow',
    description: 'Paste the job and the resume you sent. Roleflow tells you the real reason you were passed over, and how to fix it.',
  },
  '/dreamjob': {
    title: 'Dream job roadmap | Roleflow',
    description: 'Name the job you actually want. Roleflow builds a six-month plan from where you are now to there.',
  },
  '/login': {
    title: 'Log in | Roleflow',
    description: 'Log in to Roleflow to pick up where you left off.',
    noindex: true,
  },
  '/profile': {
    title: 'Profile | Roleflow',
    description: 'Your Roleflow profile.',
    noindex: true,
  },
  '/dashboard': {
    title: 'Dashboard | Roleflow',
    description: 'Your Roleflow dashboard.',
    noindex: true,
  },
}

function setMeta(selector, create, content) {
  let el = document.head.querySelector(selector)
  if (!el) {
    el = create()
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

function setCanonical(href) {
  let el = document.head.querySelector('link[rel="canonical"]')
  if (!href) {
    if (el) el.remove()
    return
  }
  if (!el) {
    el = document.createElement('link')
    el.setAttribute('rel', 'canonical')
    document.head.appendChild(el)
  }
  el.setAttribute('href', href)
}

export default function Seo() {
  const { pathname } = useLocation()

  useEffect(() => {
    const path = pathname.replace(/\/+$/, '') || '/'
    const page = PAGES[path]
    const unknown = !page

    const title = page ? page.title : 'Page not found | Roleflow'
    const description = page
      ? page.description
      : 'This Roleflow page does not exist.'
    const noindex = unknown || Boolean(page.noindex)

    document.title = title
    setMeta('meta[name="description"]', () => {
      const el = document.createElement('meta')
      el.setAttribute('name', 'description')
      return el
    }, description)
    setMeta('meta[property="og:title"]', () => {
      const el = document.createElement('meta')
      el.setAttribute('property', 'og:title')
      return el
    }, title)
    setMeta('meta[property="og:description"]', () => {
      const el = document.createElement('meta')
      el.setAttribute('property', 'og:description')
      return el
    }, description)

    if (page && !page.noindex) {
      const canonical = path === '/' ? SITE + '/' : SITE + path
      setCanonical(canonical)
      setMeta('meta[property="og:url"]', () => {
        const el = document.createElement('meta')
        el.setAttribute('property', 'og:url')
        return el
      }, canonical)
    } else {
      setCanonical(null)
      const ogUrl = document.head.querySelector('meta[property="og:url"]')
      if (ogUrl) ogUrl.remove()
    }

    let robots = document.head.querySelector('meta[name="robots"]')
    if (noindex) {
      if (!robots) {
        robots = document.createElement('meta')
        robots.setAttribute('name', 'robots')
        document.head.appendChild(robots)
      }
      robots.setAttribute('content', 'noindex')
    } else if (robots) {
      robots.remove()
    }
  }, [pathname])

  return null
}
