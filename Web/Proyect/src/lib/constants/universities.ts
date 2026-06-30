/**
 * Universities shown in the hero "trusted by" logo rail.
 *
 * The composite source PNG was sliced offline (alpha-bounding-box
 * detector) into individual files under `public/images/universities/`.
 * Natural width/height are baked in so next/image can reserve the right
 * slot up front — without this, each logo's container re-sizes when the
 * real PNG loads, jolting the marquee.
 */

export interface UniversityLogo {
  src: string;
  width: number; // natural source-PNG width  (px)
  height: number; // natural source-PNG height (px)
}

export const UNIVERSITY_LOGOS: UniversityLogo[] = [
  { src: "/images/universities/logo-00.webp", width: 112, height: 298 },
  { src: "/images/universities/logo-01.webp", width: 206, height: 298 },
  { src: "/images/universities/logo-02.webp", width: 287, height: 298 },
  { src: "/images/universities/logo-03.webp", width: 296, height: 298 },
  { src: "/images/universities/logo-04.webp", width: 223, height: 298 },
  { src: "/images/universities/logo-05.webp", width: 256, height: 298 },
  { src: "/images/universities/logo-06.webp", width: 291, height: 298 },
  { src: "/images/universities/logo-07.webp", width: 287, height: 298 },
  { src: "/images/universities/logo-08.webp", width: 293, height: 298 },
  { src: "/images/universities/logo-09.webp", width: 292, height: 298 },
  { src: "/images/universities/logo-10.webp", width: 308, height: 298 },
  { src: "/images/universities/logo-11.webp", width: 299, height: 298 },
  { src: "/images/universities/logo-12.webp", width: 267, height: 298 },
  { src: "/images/universities/logo-13.webp", width: 303, height: 284 },
  { src: "/images/universities/logo-14.webp", width: 321, height: 284 },
  { src: "/images/universities/logo-15.webp", width: 290, height: 284 },
  { src: "/images/universities/logo-16.webp", width: 286, height: 284 },
  { src: "/images/universities/logo-17.webp", width: 303, height: 284 },
  { src: "/images/universities/logo-18.webp", width: 260, height: 284 },
  { src: "/images/universities/logo-19.webp", width: 287, height: 284 },
  { src: "/images/universities/logo-20.webp", width: 327, height: 284 },
  { src: "/images/universities/logo-21.webp", width: 313, height: 284 },
  { src: "/images/universities/logo-22.webp", width: 100, height: 284 },
  { src: "/images/universities/logo-23.webp", width: 207, height: 284 },
  { src: "/images/universities/logo-24.webp", width: 316, height: 284 },
  { src: "/images/universities/logo-25.webp", width: 285, height: 284 },
  { src: "/images/universities/logo-26.webp", width: 77, height: 251 },
  { src: "/images/universities/logo-27.webp", width: 221, height: 251 },
  { src: "/images/universities/logo-28.webp", width: 93, height: 251 },
  { src: "/images/universities/logo-29.webp", width: 206, height: 251 },
  { src: "/images/universities/logo-30.webp", width: 298, height: 251 },
  { src: "/images/universities/logo-31.webp", width: 312, height: 251 },
  { src: "/images/universities/logo-32.webp", width: 292, height: 251 },
  { src: "/images/universities/logo-33.webp", width: 303, height: 251 },
  { src: "/images/universities/logo-34.webp", width: 290, height: 251 },
  { src: "/images/universities/logo-35.webp", width: 276, height: 251 },
  { src: "/images/universities/logo-36.webp", width: 310, height: 251 },
  { src: "/images/universities/logo-37.webp", width: 308, height: 251 },
  { src: "/images/universities/logo-38.webp", width: 309, height: 251 },
  { src: "/images/universities/logo-39.webp", width: 264, height: 251 },
  { src: "/images/universities/logo-40.webp", width: 309, height: 178 },
  { src: "/images/universities/logo-41.webp", width: 297, height: 178 },
  { src: "/images/universities/logo-42.webp", width: 308, height: 178 },
  { src: "/images/universities/logo-43.webp", width: 289, height: 178 },
  { src: "/images/universities/logo-44.webp", width: 304, height: 178 },
  { src: "/images/universities/logo-45.webp", width: 143, height: 178 },
  { src: "/images/universities/logo-46.webp", width: 167, height: 178 },
  { src: "/images/universities/logo-47.webp", width: 314, height: 178 },
  { src: "/images/universities/logo-48.webp", width: 301, height: 178 },
  { src: "/images/universities/logo-49.webp", width: 274, height: 178 },
  { src: "/images/universities/logo-50.webp", width: 314, height: 178 },
  { src: "/images/universities/logo-51.webp", width: 319, height: 178 },
  { src: "/images/universities/logo-52.webp", width: 292, height: 178 },
  { src: "/images/universities/logo-53.webp", width: 316, height: 267 },
  { src: "/images/universities/logo-54.webp", width: 294, height: 267 },
  { src: "/images/universities/logo-55.webp", width: 314, height: 267 },
  { src: "/images/universities/logo-56.webp", width: 312, height: 267 },
  { src: "/images/universities/logo-57.webp", width: 300, height: 267 },
  { src: "/images/universities/logo-58.webp", width: 291, height: 267 },
  { src: "/images/universities/logo-59.webp", width: 78, height: 267 },
  { src: "/images/universities/logo-60.webp", width: 215, height: 267 },
  { src: "/images/universities/logo-61.webp", width: 283, height: 267 },
  { src: "/images/universities/logo-62.webp", width: 195, height: 267 },
  { src: "/images/universities/logo-63.webp", width: 87, height: 267 },
  { src: "/images/universities/logo-64.webp", width: 212, height: 267 },
  { src: "/images/universities/logo-65.webp", width: 126, height: 267 },
  { src: "/images/universities/logo-66.webp", width: 191, height: 267 },
  { src: "/images/universities/logo-67.webp", width: 292, height: 267 },
];
