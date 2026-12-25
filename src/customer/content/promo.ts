import { asset } from "../lib/basePath";
/**
 * Content for the "Why Ecomdy" section (replaces "What's new", supervisor 2026-12-11) and the video.
 *
 * Everything here is copied from Ecomdy's own website on 2026-12-11, quotes word for word:
 *  - stats + awards: https://ecomdymedia.com/company-about-us
 *  - testimonials: https://ecomdymedia.com/ ("What customers talk about us"), Trustpilot links as given there
 *  - "Innovation in Agency" award: the standard Ecomdy footer (Market Tools)
 * TO CONFIRM with Ecomdy marketing before launch (numbers change).
 * Later: admins edit this from the admin view (supervisor: "can be editable by admin"); needs an admin screen
 * (Bel) and a backend. Until then, edit this file.
 */

/** The marketing video (Kelly is making it). Leave empty to show the "coming soon" frame. */
export const VIDEO = {
  src: asset("/video/hidy-how-it-works.mp4"),
  /** Optional still shown before it plays. */
  poster: asset("/video/hidy-how-it-works-poster.jpg"),
  title: "See how HiDY works",
  length: "38 sec",
};

export const STATS = [
  { value: "7+", label: "Years of experience" },
  { value: "50K+", label: "Clients" },
  { value: "120+", label: "Partners" },
  { value: "60+", label: "Countries" },
];

export interface Award { title: string; by: string; year: string }
export const AWARDS: Award[] = [
  { title: "Campaign Management award", by: "TikTok", year: "2022" },
  { title: "TikTok Agency Partner badge", by: "TikTok", year: "2023" },
  { title: "Agency Marketing Partner of the Year", by: "TikTok", year: "2024" },
  { title: "Innovation in Agency", by: "TikTok Partner\nInnovation Awards", year: "2026" },
];

/** topic: what the review is about, shown as a tag so customers spot proof for their own situation.
 *  country + location ([latitude, longitude]): where the globe in "Why Ecomdy" turns to for this review. */
export interface Testimonial {
  /** The blue card title, as on ecomdymedia.com. */
  title: string;
  quote: string; name: string; detail: string;
  /** Profile photo, the same one ecomdymedia.com shows (public/testimonials/, 73px originals). */
  photo?: string; topic: string; country: string; location: [number, number]; link?: string;
}
export const TESTIMONIALS: Testimonial[] = [
  {
    title: "Love to work on the next project",
    quote: "Ecomdy is an amazing company. The best in ad management and agency business around! I definitely suggest working with them! They provide amazing and fast replies, along with outstanding customer service.",
    name: "Alexander David Manns",
    photo: asset("/testimonials/alexander-david-manns.png"),
    country: "US",
    location: [39, -98],
    detail: "Owner of Krushley · US",
    topic: "Agency service",
    link: "https://www.trustpilot.com/users/641bcbc1e9df2b0012a50a8b",
  },
  {
    title: "Awesome support",
    quote: "Awesome support! My account was suspended without any violations, but the customer support team at Ecomdy was incredibly helpful...",
    name: "Phuong Ly",
    photo: asset("/testimonials/phuong-ly.png"),
    country: "Vietnam",
    location: [16, 107],
    detail: "Vietnam",
    topic: "Account suspended",
  },
  {
    title: "Best team ever!",
    quote: "Just an amazing service support on WhatsApp as well, resolving issues within minutes, plus giving ad suggestions with positive results...",
    name: "Peter W.",
    photo: asset("/testimonials/peter-w.png"),
    country: "Thailand",
    location: [15, 101],
    detail: "Thailand",
    topic: "Fast support",
  },
  {
    title: "Great Customer Service",
    quote: "Well, last month, my TikTok account got suspended because of a policy violation. But Tina was there to guide me & she helped me resolve the issue...",
    name: "Kiddie Wink",
    photo: asset("/testimonials/kiddie-wink.png"),
    country: "Pakistan",
    location: [30, 70],
    detail: "Pakistan",
    topic: "Policy violation",
  },
  {
    title: "Impressive Showcase!",
    quote: "Excellent marketing agency. I have managed to scale a couple of stores to good numbers...",
    name: "Ali Husain Abdul Hadi",
    photo: asset("/testimonials/ali-husain-abdul-hadi.png"),
    country: "Ecuador",
    location: [-1.8, -78],
    detail: "Ecuador",
    topic: "Scaling stores",
    link: "https://www.trustpilot.com/users/61ea2cebabf9a300128443c5",
  },
  {
    title: "Impressive Showcase!",
    quote: "A life saver solution for people who want to target US and other big countries. I'll recommend it to all my friends!",
    name: "Zinedine Omari",
    photo: asset("/testimonials/zinedine-omari.png"),
    country: "Algeria",
    location: [28, 3],
    detail: "Algeria",
    topic: "Reaching the US",
    link: "https://www.trustpilot.com/users/61ade5dd255f41001276f833",
  },
];
