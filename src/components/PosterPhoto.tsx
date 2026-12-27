import { useState } from 'react'

/** Real race photos (Pexels licence: free for commercial use). The first four are on Cloudinary, the rest load from Pexels. */
export const PHOTOS = [
  ...[1, 2, 3, 4].map((n) => `https://res.cloudinary.com/nwq5sdgj/image/upload/f_auto,q_auto,w_1400/apex-atlas/posters/race-${n}`),
  ...[12795, 13602282].map((id) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=1400`),
]
const ART = '/art/scene.svg'

/** A photo printed like a 1970s poster. Falls back to the drawn poster scene if the photo is missing. */
export default function PosterPhoto({
  index = 0,
  className = '',
  position = 'center',
  alt = 'Vintage race car, printed in the style of a 1970s race poster',
}: {
  index?: number
  className?: string
  position?: string
  alt?: string
}) {
  const [failed, setFailed] = useState(false)
  const src = PHOTOS[Math.abs(index) % PHOTOS.length]

  if (failed)
    return (
      <div className={`relative overflow-hidden ${className}`}>
        <img src={ART} alt={alt} className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: 'center bottom' }} />
      </div>
    )

  return (
    <div
      className={`relative isolate overflow-hidden ${className}`}
      style={{ background: 'linear-gradient(180deg, #F4B54A 0%, #EE7A40 45%, #F1E6CE 100%)' }}
    >
      <img
        src={src}
        alt={alt}
        onError={() => setFailed(true)}
        fetchPriority="high"
        decoding="async"
        className="absolute inset-0 h-full w-full object-cover mix-blend-multiply"
        style={{ objectPosition: position, filter: 'grayscale(1) contrast(1.4) brightness(1.18)' }}
      />
      <div aria-hidden className="absolute inset-0 mix-blend-lighten" style={{ background: 'linear-gradient(180deg, #5E220C 0%, #3A1F16 55%, #1E3A4A 100%)' }} />
      <div aria-hidden className="halftone absolute inset-0 opacity-25 mix-blend-multiply" />
      <div aria-hidden className="grain absolute inset-0 opacity-60" />
    </div>
  )
}