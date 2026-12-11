import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import {defineConfig} from 'vite';

const ROOT_DIR = path.dirname(fileURLToPath(import.meta.url));

interface StaticSeoPage {
  routePath: string;
  title: string;
  description: string;
  heading: string;
  bodyHtml: string;
}

const CANONICAL_ORIGIN = 'https://baseer777.github.io/dr-irfan-marwat';
const CLINIC_NAME = 'Dr. Irfan Ullah Marwat Pediatric Clinic';
const CLINIC_ADDRESS = 'Hamza Medical Store, Ground Floor, Gilani Market, Opposite Trauma Center Emergency Gate, D.I. Khan, Pakistan';

const STATIC_SERVICE_PAGES: StaticSeoPage[] = [
  {
    routePath: 'services/general-pediatric-consultation',
    title: 'General Pediatric Consultation | Dr. Irfan Ullah Marwat',
    description: 'Unhurried 15–20 minute child checkup by Dr. Irfan Ullah Marwat (MBBS, FCPS Paediatrics) opposite Trauma Center, D.I. Khan.',
    heading: 'General Pediatric Consultation',
    bodyHtml: '<p>Dedicated 15–20 minute pediatric examination covering fever, infections, appetite, rashes, and routine wellness with attached Hamza Medical Store, Laboratory, X-Ray, and Ultrasound.</p>',
  },
  {
    routePath: 'services/newborn-infant-care',
    title: 'Newborn and Infant Care | Dr. Irfan Ullah Marwat',
    description: 'Gentle neonatal checkups, jaundice screening, cord care, and newborn feeding guidance in D.I. Khan by Dr. Irfan Ullah Marwat.',
    heading: 'Newborn and Infant Care',
    bodyHtml: '<p>Comprehensive first-year infant checkups monitoring weight gain, newborn jaundice, umbilical cord care, safe sleep, and breastfeeding support.</p>',
  },
  {
    routePath: 'services/child-growth-monitoring',
    title: 'Child Growth Monitoring | Dr. Irfan Ullah Marwat',
    description: 'WHO height, weight, and BMI-for-age pediatric growth tracking in D.I. Khan with Dr. Irfan Ullah Marwat.',
    heading: 'Child Growth Monitoring',
    bodyHtml: '<p>Structured longitudinal tracking of infant and child height, weight, and BMI against WHO pediatric standards.</p>',
  },
  {
    routePath: 'services/vaccination-immunization',
    title: 'Vaccination Prescription & EPI Guidance | Dr. Irfan Ullah Marwat',
    description: 'Vaccination prescriptions, catch-up planning, and Government EPI Center guidance by Dr. Irfan Ullah Marwat in D.I. Khan.',
    heading: 'Vaccination Prescription & EPI Guidance',
    bodyHtml: '<p>Vaccines are administered at Government EPI Centers. Dr. Irfan Ullah Marwat reviews immunization records, writes vaccination prescriptions, and plans catch-up schedules.</p>',
  },
  {
    routePath: 'services/fever-childhood-infections',
    title: 'Fever & Common Childhood Infections | Dr. Irfan Ullah Marwat',
    description: 'Accurate clinical evaluation of childhood fevers, throat, ear, and stomach infections with attached laboratory support in D.I. Khan.',
    heading: 'Fever and Common Childhood Infections',
    bodyHtml: '<p>Evidence-based evaluation distinguishing viral and bacterial illnesses, avoiding unnecessary antibiotics, with on-site laboratory testing when required.</p>',
  },
  {
    routePath: 'services/allergy-respiratory-health',
    title: 'Allergy & Respiratory Health | Dr. Irfan Ullah Marwat',
    description: 'Pediatric asthma, wheezing, seasonal allergy, and cough management with attached chest X-Ray support in D.I. Khan.',
    heading: 'Allergy and Respiratory Health',
    bodyHtml: '<p>Focused pediatric chest care covering recurrent cough, wheezing, asthma inhaler technique coaching, and attached X-Ray access.</p>',
  },
  {
    routePath: 'services/nutrition-feeding-guidance',
    title: 'Child Nutrition & Feeding Guidance | Dr. Irfan Ullah Marwat',
    description: '6-month weaning plans, iron-rich Pakistani family diet advice, and picky-eater pediatric counseling in D.I. Khan.',
    heading: 'Nutrition and Feeding Guidance',
    bodyHtml: '<p>Practical breastfeeding, 6-month complementary feeding, anemia prevention, and healthy childhood weight guidance.</p>',
  },
  {
    routePath: 'services/developmental-assessment',
    title: 'Child Developmental Assessment | Dr. Irfan Ullah Marwat',
    description: 'Motor, speech, social, and cognitive milestone screening for infants and young children in D.I. Khan.',
    heading: 'Developmental Assessment',
    bodyHtml: '<p>Age-based milestone screening covering sitting, walking, speech, eye contact, and early supportive guidance for families.</p>',
  },
  {
    routePath: 'services/adolescent-health-consultation',
    title: 'Adolescent Health Consultation | Dr. Irfan Ullah Marwat',
    description: 'Respectful medical care for growing pre-teens and teenagers covering puberty, growth spurts, nutrition, and sleep.',
    heading: 'Adolescent Health Consultation',
    bodyHtml: '<p>Comprehensive health consultations for pre-teens and adolescents addressing growth, nutrition, sleep routines, and school wellness.</p>',
  },
  {
    routePath: 'services/preventive-child-healthcare',
    title: 'Preventive Child Healthcare | Dr. Irfan Ullah Marwat',
    description: 'Well-child checkups, school readiness exams, hygiene education, and seasonal illness prevention in D.I. Khan.',
    heading: 'Preventive Child Healthcare',
    bodyHtml: '<p>Annual well-child physicals, school health reviews, and seasonal hydration and hygiene guidance tailored for D.I. Khan families.</p>',
  },
];

const STATIC_PUBLIC_PAGES: StaticSeoPage[] = [
  {
    routePath: 'about',
    title: 'About Dr. Irfan Ullah Marwat | MBBS (KMC Peshawar), FCPS (Paediatrics)',
    description: '8 years of pediatric experience across KTH Peshawar, LRH Peshawar, and DHQ Hospital D.I. Khan. Clinic opposite Trauma Center Emergency Gate.',
    heading: 'About Dr. Irfan Ullah Marwat — MBBS (KMC Peshawar), FCPS (Paediatrics)',
    bodyHtml: '<p>Consultant Pediatrician with 8 years of experience across Khyber Teaching Hospital (KTH) Peshawar, Lady Reading Hospital (LRH) Peshawar, and DHQ Hospital D.I. Khan. Attached Hamza Medical Store, Laboratory, X-Ray, and Ultrasound.</p>',
  },
  {
    routePath: 'services',
    title: 'Pediatric Services | Dr. Irfan Ullah Marwat Pediatric Clinic',
    description: 'Explore all 10 specialized child healthcare services offered daily from 10 AM to 4 PM opposite Trauma Center Emergency Gate, D.I. Khan.',
    heading: '10 Specialized Pediatric Services in D.I. Khan',
    bodyHtml: '<ul>' + STATIC_SERVICE_PAGES.map((s) => `<li><a href="./${s.routePath}">${s.heading}</a> — ${s.description}</li>`).join('') + '</ul>',
  },
  ...STATIC_SERVICE_PAGES,
  {
    routePath: 'book',
    title: 'Book Pediatric Appointment | Dr. Irfan Ullah Marwat',
    description: 'Book an online appointment with Dr. Irfan Ullah Marwat (Daily Mon–Sun 10 AM – 4 PM, PKR 1,000 Cash, 7-day free follow-up).',
    heading: 'Book Pediatric Appointment Online',
    bodyHtml: '<p>Open daily Monday to Sunday, 10:00 AM – 4:00 PM (minimum 15–20 minute checkup per child). Consultation fee PKR 1,000 (Clinic Cash), concession for deserving patients, 7-day free follow-up. Emergency cases must visit Trauma Center Emergency directly.</p>',
  },
  {
    routePath: 'fees',
    title: 'Consultation Fees & Cash Policy | Dr. Irfan Ullah Marwat',
    description: 'PKR 1,000 consultation fee (Clinic Cash), special concession for poor/deserving patients, and free follow-up within 7 days.',
    heading: 'Transparent Consultation Fees & Concession Policy',
    bodyHtml: '<p>Standard consultation fee is PKR 1,000 (cash at clinic desk), with concession for poor/deserving patients and free follow-up checkups within 7 days.</p>',
  },
  {
    routePath: 'tools',
    title: 'Child Health Tools & Downloadable Parent PDF Guides | Dr. Irfan Ullah Marwat',
    description: 'Pakistan EPI Vaccination Tracker, WHO Growth Chart, Child BMI Calculator, Milestones, and bilingual downloadable PDF guides.',
    heading: 'Interactive Pediatric Health Tools & Parent PDF Guides',
    bodyHtml: '<p>Free parent resources: Pakistan EPI Vaccination Tracker, WHO Growth Chart (0–60 months), Pediatric BMI-for-Age Calculator, Developmental Milestones, and bilingual PDF guides for Newborn Care, Feeding/Weaning, Fever Management, and Vaccination Card.</p>',
  },
  {
    routePath: 'kids',
    title: 'Kids Health Zone | Dr. Irfan Ullah Marwat Pediatric Clinic',
    description: 'Interactive healthy habits activities and cheerful clinic preparation for young children.',
    heading: 'Kids Health Zone',
    bodyHtml: '<p>Fun child-friendly activities helping children feel comfortable before visiting Dr. Irfan Ullah Marwat.</p>',
  },
  {
    routePath: 'blog',
    title: 'Parent Child Health Education Blog | Dr. Irfan Ullah Marwat',
    description: 'Bilingual English and Urdu child health education articles covering newborn care, fever safety, and Pakistan EPI immunization.',
    heading: 'Parent Health Education Articles',
    bodyHtml: '<p>Doctor-reviewed child health articles in English and Urdu for parents in D.I. Khan and across Pakistan.</p>',
  },
  {
    routePath: 'faq',
    title: 'Frequently Asked Questions (FAQ) | Dr. Irfan Ullah Marwat',
    description: 'Clinic location opposite Trauma Center Emergency Gate, daily 10 AM – 4 PM timings, PKR 1,000 fee, EPI guidance, and 1-attendant policy.',
    heading: 'Frequently Asked Questions',
    bodyHtml: `<p>Clinic Address: ${CLINIC_ADDRESS}. Timings: Daily Mon–Sun 10:00 AM – 4:00 PM. Fee: PKR 1,000 (7-day free follow-up). Only 1 attendant allowed inside consultation room.</p>`,
  },
  {
    routePath: 'contact',
    title: 'Contact, Location & Google Map | Dr. Irfan Ullah Marwat',
    description: 'Hamza Medical Store, Ground Floor, Gilani Market, Opposite Trauma Center Emergency Gate, D.I. Khan. Call 0335-1864333 / WhatsApp 0333-4164333.',
    heading: 'Contact & Visit Clinic',
    bodyHtml: `<p>${CLINIC_ADDRESS}. Appointment Phone: 0335-1864333 · Official WhatsApp: 0333-4164333 · Email: irfankmcit15@yahoo.com.</p>`,
  },
  {
    routePath: 'legal',
    title: 'Privacy Policy, Data Protection & Medical Disclaimer | Dr. Irfan Ullah Marwat',
    description: 'Child health data privacy, Firestore security, retention period, parent self-service deletion rights, and medical disclaimer.',
    heading: 'Privacy Policy, Child Data Protection & Medical Disclaimer',
    bodyHtml: '<p>Parent and child records are strictly isolated to the authenticated parent and authorized clinic staff. Parents may delete their account and all linked clinic records directly from the Parent Portal at any time.</p>',
  },
];

function escapeHtml(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function buildGithubPages404Html(basePath: string): string {
  const pathSegmentsToKeep = basePath === '/' ? 0 : basePath.replace(/^\/|\/$/g, '').split('/').length;
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>${CLINIC_NAME}</title>
    <script>
      (function () {
        var pathSegmentsToKeep = ${pathSegmentsToKeep};
        var l = window.location;
        l.replace(
          l.protocol + '//' + l.hostname + (l.port ? ':' + l.port : '') +
          l.pathname.split('/').slice(0, 1 + pathSegmentsToKeep).join('/') + '/?/' +
          l.pathname.slice(1).split('/').slice(pathSegmentsToKeep).join('/').replace(/&/g, '~and~') +
          (l.search ? '&' + l.search.slice(1).replace(/&/g, '~and~') : '') +
          l.hash
        );
      })();
    </script>
  </head>
  <body></body>
</html>
`;
}

export default defineConfig(() => {
  const envBasePath = process.env.VITE_BASE_PATH || '/';
  let resolvedBase = envBasePath;
  return {
    base: envBasePath,
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/, generates static prerendered HTML files for all public SEO routes,
      // and writes dist/404.html for GitHub Pages SPA path-based routing. Do not remove.
      {
        name: 'copy-unbundled-src-assets-and-prerender-seo',
        apply: 'build',
        configResolved(config): void {
          resolvedBase = config.base || envBasePath;
        },
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(ROOT_DIR, 'dist');
          const srcAssets = path.resolve(ROOT_DIR, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }

          const indexHtmlPath = path.join(distDir, 'index.html');
          if (!fs.existsSync(indexHtmlPath)) {
            return;
          }

          const baseIndexHtml = fs.readFileSync(indexHtmlPath, 'utf-8');

          // Generate per-route static HTML pages with unique metadata and real crawlable HTML content
          for (const page of STATIC_PUBLIC_PAGES) {
            const canonicalUrl = `${CANONICAL_ORIGIN}/${page.routePath}`;
            const routeDir = path.join(distDir, ...page.routePath.split('/'));
            fs.mkdirSync(routeDir, {recursive: true});

            let pageHtml = baseIndexHtml
              .replace(/<title>[^<]*<\/title>/, `<title>${escapeHtml(page.title)}</title>`)
              .replace(
                /<meta name="description" content="[^"]*"\s*\/>/,
                `<meta name="description" content="${escapeHtml(page.description)}" />`,
              )
              .replace(
                /<link rel="canonical" href="[^"]*"\s*\/>/,
                `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`,
              )
              .replace(
                /<meta property="og:title" content="[^"]*"\s*\/>/,
                `<meta property="og:title" content="${escapeHtml(page.title)}" />`,
              )
              .replace(
                /<meta property="og:description" content="[^"]*"\s*\/>/,
                `<meta property="og:description" content="${escapeHtml(page.description)}" />`,
              )
              .replace(
                /<meta property="og:url" content="[^"]*"\s*\/>/,
                `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
              )
              .replace(
                /<meta name="twitter:title" content="[^"]*"\s*\/>/,
                `<meta name="twitter:title" content="${escapeHtml(page.title)}" />`,
              )
              .replace(
                /<meta name="twitter:description" content="[^"]*"\s*\/>/,
                `<meta name="twitter:description" content="${escapeHtml(page.description)}" />`,
              )
              .replace(
                /<div id="root"><\/div>/,
                `<div id="root"><main style="max-width:860px;margin:2rem auto;padding:1.5rem;font-family:system-ui,sans-serif;line-height:1.6;"><h1>${escapeHtml(page.heading)}</h1>${page.bodyHtml}<p><strong>${CLINIC_NAME}</strong> — ${CLINIC_ADDRESS}</p></main></div>`,
              );

            fs.writeFileSync(path.join(routeDir, 'index.html'), pageHtml, 'utf-8');
          }

          // Write GitHub Pages SPA path-preserving 404.html fallback & .nojekyll
          fs.writeFileSync(path.join(distDir, '404.html'), buildGithubPages404Html(resolvedBase), 'utf-8');
          fs.writeFileSync(path.join(distDir, '.nojekyll'), '', 'utf-8');
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(ROOT_DIR, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
