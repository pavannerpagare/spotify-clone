export const songs = [
  { id: 1, title: "Mahiye Jinna Sohna", artist: "Darshan Raval", image: "/card2img.jpeg", audio: "/songs/Mahiye Jinna Sohna Dard 320 Kbps.mp3" },
  { id: 2, title: "Naa Ready", artist: "Anirudh Ravichander, Thalapathy Vijay", image: "/card4img.jpeg", audio: "/songs/Naa Ready_320(KoshalWorld.Com).mp3" },
  { id: 3, title: "Surili Akhiyon Wale", artist: "Rahat Fateh Ali Khan", image: "/card3img.jpeg", audio: "/songs/Surili Akiyon Wale Veer 320 Kbps.mp3" },
  { id: 4, title: "Character Dheela", artist: "Pritam, Neeraj Shridhar, Amrita Kak & Amitabh Bhattacharya", image: "/character dheela.jpg", audio: "/songs/Character Dheela Ishq Ke Naam Ready 320 Kbps.mp3" },
  { id: 5, title: "Dildaara", artist: "Vishal-Shekhar & Shafqat Am", image: "/dildara.jpg", audio: "/songs/Dildaara Stand By Me Ra One 320 Kbps copy.mp3" },
  { id: 6, title: "Dilliwaali Girlfriend", artist: "Pritam, Arijit Singh, Sunidhi Chauhan", image: "/dilliwali girlfriend.jpg", audio: "/songs/Dilliwaali Girlfriend Yeh Jawaani Hai Deewani 320 Kbps.mp3" },
  { id: 7, title: "Ghungroo", artist: "Arijit Singh & Shilpa Rao", image: "/ghongaroo.jpg", audio: "/songs/Ghungroo War 320 Kbps.mp3" },
  { id: 8, title: "Jhak Maar Ke", artist: "Pritam, Neeraj Shridhar, Harshdeep Kaur", image: "/jhak mar ke.jpg", audio: "/songs/Jhak Maar Ke Desi Boyz 320 Kbps.mp3" },
  { id: 9, title: "Raanjhanna", artist: "A.R. Rahman, Jaswinder Singh & Shiraz Uppal", image: "/ranjhanna.jpg", audio: "/songs/Raanjhanaa A.r. Rahman 320 Kbps.mp3" },
  { id: 10, title: "Tu Jaane Na", artist: "Pritam Chakraborty & Atif Aslam", image: "/tu jane na.jpg", audio: "/songs/Tu Jaane Na Reprise Ajab Prem Ki Ghazab Kahani 320 Kbps.mp3" },
  { id: 11, title: "Levitating x Woh Ladki", artist: "Abhijit & Dua Lipa", image: "/levitating x wo ladki.jpg", audio: "/songs/Levitating x Woh Ladki Jo Mashup_320(KoshalWorld.Com).mp3" },
  { id: 12, title: "Samjhawan", artist: "Arijit Singh, Jawad Ahmad & Sharib-Toshi", image: "/card5img.jpeg", sourceUrl: "https://www.youtube.com/watch?v=uGJKP7gVdQs" },
  { id: 13, title: "Badtameez Dil", artist: "Pritam & Benny Dayal", image: "/card6img.jpeg", sourceUrl: "https://www.youtube.com/watch?v=CwG6tYDx1w4" },
  { id: 14, title: "Chikni Chameli", artist: "Ajay-Atul & Shreya Ghoshal", image: "/card1img.jpeg", sourceUrl: "https://www.youtube.com/watch?v=3Ir8hNLW1Ew" },
];

export function getSongById(id) { return songs.find((song) => song.id === Number(id)); }
