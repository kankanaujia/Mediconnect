/**
 * Extra details shown on the Hospitals page (description, website, photo),
 * keyed by hospital name in lower case. Hospitals not listed here still appear,
 * with a generic description and no photo.
 */
type HospitalInfo = { desc: string; website?: string; image?: string };

const INFO: Record<string, HospitalInfo> = {
  "manipal hospital": {
    desc: "A leading healthcare provider committed to delivering comprehensive and compassionate medical services to the community.",
    website: "https://www.manipalhospitals.com/",
    image: "/images/hospitals/hospital1.jpg",
  },
  "amar hospital": {
    desc: "Dedicated to excellence in patient care, medical education, and innovative research, serving patients with dignity and respect.",
    website: "https://amarhospital.com/",
    image: "/images/hospitals/hospital2.png",
  },
  "rajindra hospital": {
    desc: "Providing accessible and affordable healthcare services, focusing on preventative care and community wellness programs.",
    website: "https://www.rajindrahospital.com",
    image: "/images/hospitals/hospital3.jpg",
  },
  "park hospital": {
    desc: "Specializing in advanced surgical procedures and critical care, equipped with state-of-the-art technology and expert medical staff.",
    website: "https://www.parkhospital.in/",
    image: "/images/hospitals/hospital4.webp",
  },
  "patiala heart institute and multispeciality hospital": {
    desc: "A multispeciality hospital known for heart care, offering cardiology, surgery and critical care under one roof.",
    website: "https://patialaheart.com/",
    image: "/images/hospitals/hospital5.jpg",
  },
  "pgimer chandigarh": {
    desc: "Postgraduate Institute of Medical Education and Research, a premier government teaching hospital serving North India.",
    website: "https://pgimer.edu.in/",
    image: "/images/hospitals/pgimer-chandigarh.jpg",
  },
  "government medical college and hospital": {
    desc: "A government teaching hospital in Sector 32 offering affordable care across all major specialities.",
    website: "https://gmch.gov.in/",
    image: "/images/hospitals/gmch-chandigarh.jpg",
  },
  "healing hospital": {
    desc: "A private multispeciality hospital in Sector 34 with emergency, surgical and outpatient services.",
    image: "/images/hospitals/healing-chandigarh.jpg",
  },
  "dayanand medical college and hospital": {
    desc: "One of Punjab's largest teaching hospitals, known for cardiology, neurosciences and cancer care.",
    website: "https://www.dmch.edu/",
    image: "/images/hospitals/dmc-ludhiana.jpg",
  },
  "christian medical college and hospital": {
    desc: "A historic teaching hospital on Brown Road serving Ludhiana since 1894, with a wide range of specialities.",
    website: "https://www.cmcludhiana.in/",
    image: "/images/hospitals/cmc-ludhiana.jpg",
  },
  "fortis hospital ludhiana": {
    desc: "A modern multispeciality hospital on Chandigarh Road with advanced diagnostics and critical care.",
    website: "https://www.fortishealthcare.com/",
    image: "/images/hospitals/fortis-ludhiana.jpg",
  },
  "amandeep hospital": {
    desc: "A well-known multispeciality hospital in Amritsar, especially for orthopaedics and trauma care.",
    website: "https://www.amandeephospital.org/",
    image: "/images/hospitals/amandeep-amritsar.jpg",
  },
  "fortis escorts hospital amritsar": {
    desc: "A tertiary care hospital on the Majitha Verka bypass with heart, neuro and kidney care.",
    website: "https://www.fortishealthcare.com/",
    image: "/images/hospitals/fortis-escorts-amritsar.jpg",
  },
  "guru nanak dev hospital": {
    desc: "The government teaching hospital of Amritsar, attached to Government Medical College.",
    image: "/images/hospitals/gndh-amritsar.jpg",
  },
  "aiims new delhi": {
    desc: "All India Institute of Medical Sciences, India's leading public medical institute and hospital.",
    website: "https://www.aiims.edu/",
    image: "/images/hospitals/aiims-delhi.jpg",
  },
  "sir ganga ram hospital": {
    desc: "A large non-profit multispeciality hospital in Rajinder Nagar, known for transplant and gastro care.",
    website: "https://sgrh.com/",
    image: "/images/hospitals/sir-ganga-ram.jpg",
  },
  "indraprastha apollo hospitals": {
    desc: "A flagship Apollo hospital at Sarita Vihar offering advanced care across specialities.",
    website: "https://www.apollohospitals.com/",
    image: "/images/hospitals/apollo-delhi.jpg",
  },
  "max super speciality hospital, saket": {
    desc: "A tertiary care hospital in Saket with strong cardiac, cancer and neuro programmes.",
    website: "https://www.maxhealthcare.in/",
    image: "/images/hospitals/max-saket.jpg",
  },
};

export function hospitalInfo(name: string): HospitalInfo {
  return (
    INFO[name.trim().toLowerCase()] ?? {
      desc: "A MediConnect partner hospital. Book appointments with its doctors online.",
    }
  );
}
