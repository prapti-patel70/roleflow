import { useLocation } from 'react-router-dom'

const PAGES = {
  about: {
    title: 'About Roleflow',
    body: 'Roleflow is a career companion. Upload a PDF resume, then use job matches, interview practice, rejection autopsy and a dream-job roadmap built around that resume. Place data from GeoNames, CC BY 4.0.',
  },
  contact: {
    title: 'Contact',
    body: 'Roleflow was built by Prapti Patel. This local copy does not send messages. Use the GitHub repository prapti-patel70/roleflow for project contact.',
  },
  privacy: {
    title: 'Privacy',
    body: 'Your resume text is stored in this browser. If you are signed in, it is also saved on the backend under your account id. Signing out does not delete that saved resume. Clearing local data on the profile page removes the copy in this browser only.',
  },
  terms: {
    title: 'Terms',
    body: 'Roleflow gives practice feedback and job suggestions. It is not a hiring decision, and job links go to the original listing.',
  },
}

export default function InfoPage() {
  const page = useLocation().pathname.replace('/', '')
  const content = PAGES[page] || PAGES.about
  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-16">
      <h1 className="t-h2">{content.title}</h1>
      <p className="t-body" style={{ color: 'var(--muted)', marginTop: '1rem' }}>{content.body}</p>
    </div>
  )
}
