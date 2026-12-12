import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import '@fontsource/rubik/400.css'
import '@fontsource/rubik/500.css'
import '@fontsource/rubik/700.css'
import '@fontsource/rubik/900.css'
import LightsLoader from './components/LightsLoader'
import { DiscoBackdrop } from './components/ThemeToggle'
import { NotFound, OfflineBanner, PageBoundary } from './components/ErrorScreen'
import Home from './pages/Home'
import { armMusicOnFirstGesture } from './lib/sound'
import { startMonitoring } from './lib/monitor'
import './lib/install' // starts listening for the browser's install offer straight away
import './index.css'

startMonitoring()
armMusicOnFirstGesture()

const Play = lazy(() => import('./pages/Play'))
const Explore = lazy(() => import('./pages/Explore'))
const Grid = lazy(() => import('./pages/Grid'))
const Room = lazy(() => import('./pages/Room'))
const RaceResult = lazy(() => import('./pages/RaceResult'))
const Leaderboard = lazy(() => import('./pages/Leaderboard'))
const Legal = lazy(() => import('./pages/Legal'))
const About = lazy(() => import('./pages/About'))
const About = lazy(() => import('./pages/About'))
const About = lazy(() => import('./pages/About'))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DiscoBackdrop />
    <BrowserRouter>
      <PageBoundary>
        <Suspense fallback={<LightsLoader label="Heading to the pit lane" />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/play/:mode" element={<Play />} />
            <Route path="/explore" element={<Explore />} />
            <Route path="/grid" element={<Grid />} />
            <Route path="/grid/:code" element={<Room />} />
            <Route path="/race/:id" element={<RaceResult />} />
            <Route path="/leaderboard" element={<Leaderboard />} />
            <Route path="/legal" element={<Legal />} />
            <Route path="/about" element={<About />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </PageBoundary>
      <OfflineBanner />
    </BrowserRouter>
  </StrictMode>,
)
