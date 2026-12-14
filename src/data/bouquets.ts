// Editable sample catalog: text, display prices, colors and flower recipes.
// These are demo bouquets, not live products or checkout prices.
// Sample florist catalogue for the /florist page. Names, wording and prices are placeholders.
export type FlowerKind = "cup" | "tulip" | "daisy" | "anemone";

export type FlowerRecipe = {
  kind: FlowerKind;
  count: number;
  size: number;
  inner: string;
  outer: string;
  centre?: string;
  petals?: number;
  open?: number;
};

export type Bouquet = {
  id: string;
  salutation: string;
  name: string;
  /** Headline: two lines in capitals, then one in italics. */
  title: [string, string, string];
  line: string;
  stems: string;
  sendFor: string;
  card: string;
  price: string;
  /** The page colour behind this bouquet; dark ones switch the text to cream. */
  bg: string;
  dark: boolean;
  accent: string;
  /** Large faint word behind the bouquet. */
  word: string;
  ribbon: string;
  paper: string;
  flowers: FlowerRecipe[];
};

export const bouquets: Bouquet[] = [
  {
    id: "dear-you",
    salutation: "Dear you,",
    name: "The First Hello",
    title: ["Finally,", "the first", "hello."],
    line: "For the message you keep drafting and never send.",
    stems: "Blush ranunculus · cream spray rose · eucalyptus",
    sendFor: "First dates, new neighbours",
    card: "“I have been meaning to write.”",
    price: "₹1,450",
    bg: "#173a3a",
    dark: true,
    accent: "#f5a9a0",
    word: "Hello",
    ribbon: "#d9667a",
    paper: "#fbf1e4",
    flowers: [
      { kind: "cup", count: 9, size: 0.6, inner: "#e2687a", outer: "#fbc9c0", petals: 40 },
      { kind: "cup", count: 6, size: 0.5, inner: "#f1d6ac", outer: "#fff6e8", petals: 26, open: 1.0 },
      { kind: "cup", count: 5, size: 0.36, inner: "#d4566a", outer: "#f39a9e", petals: 12, open: 0.6 },
    ],
  },
  {
    id: "im-sorry",
    salutation: "I’m sorry,",
    name: "The Olive Branch",
    title: ["Quieter", "than an", "excuse."],
    line: "White tulips and pale anemones, for the talk you still owe.",
    stems: "White tulip · blue anemone · olive leaf",
    sendFor: "Missed calls, mended fences",
    card: "“No excuses. Just this.”",
    price: "₹1,250",
    bg: "#cfdfec",
    dark: false,
    accent: "#4b74a6",
    word: "Sorry",
    ribbon: "#7d9cc0",
    paper: "#f6f5f0",
    flowers: [
      { kind: "anemone", count: 9, size: 0.6, inner: "#9fbbe0", outer: "#e6eefb", centre: "#262a40" },
      { kind: "tulip", count: 7, size: 0.56, inner: "#e9e4d2", outer: "#ffffff" },
      { kind: "cup", count: 4, size: 0.46, inner: "#dfe8f4", outer: "#ffffff", petals: 26, open: 1.1 },
    ],
  },
  {
    id: "thank-you",
    salutation: "Thank you,",
    name: "The Standing Ovation",
    title: ["Thanks,", "said out", "loud."],
    line: "A sunny armful that refuses to be modest about it.",
    stems: "Golden daisy · marguerite · marigold",
    sendFor: "Favours, teachers, good neighbours",
    card: "“You showed up before I asked.”",
    price: "₹1,150",
    bg: "#f5dc98",
    dark: false,
    accent: "#b4610a",
    word: "Merci",
    ribbon: "#e59a1c",
    paper: "#fdf6e0",
    flowers: [
      { kind: "daisy", count: 8, size: 0.66, inner: "#f6bd22", outer: "#fde070", centre: "#6b4219" },
      { kind: "daisy", count: 6, size: 0.52, inner: "#fff6e0", outer: "#ffffff", centre: "#e0a51c" },
      { kind: "cup", count: 6, size: 0.48, inner: "#ef7d1a", outer: "#f9b243", petals: 30, open: 1.3 },
    ],
  },
  {
    id: "well-done",
    salutation: "Well done,",
    name: "The Confetti",
    title: ["You did", "the whole", "thing."],
    line: "Coral and orange, thrown in the air like the party you earned.",
    stems: "Coral peony · orange tulip · magenta ranunculus",
    sendFor: "Results day, new jobs, first keys",
    card: "“I never doubted it.”",
    price: "₹1,850",
    bg: "#1b2146",
    dark: true,
    accent: "#ff9a76",
    word: "Bravo",
    ribbon: "#f0653c",
    paper: "#fdf0e3",
    flowers: [
      { kind: "cup", count: 8, size: 0.66, inner: "#ee5a3a", outer: "#fba688", petals: 46, open: 1.35 },
      { kind: "tulip", count: 6, size: 0.54, inner: "#f39a28", outer: "#fbc75d" },
      { kind: "cup", count: 5, size: 0.46, inner: "#cf3573", outer: "#f08ab0", petals: 28 },
    ],
  },
  {
    id: "miss-you",
    salutation: "I miss you,",
    name: "The Long Distance",
    title: ["Same sky,", "different", "window."],
    line: "Lilac blooms to shorten the miles a little.",
    stems: "Violet anemone · lilac ranunculus · purple tulip",
    sendFor: "Long distance, long weeks",
    card: "“Come home soon.”",
    price: "₹1,550",
    bg: "#dad0ef",
    dark: false,
    accent: "#6846b2",
    word: "Soon",
    ribbon: "#7c5ec4",
    paper: "#f7f3fb",
    flowers: [
      { kind: "anemone", count: 8, size: 0.6, inner: "#8a69cd", outer: "#c7b3ee", centre: "#201838" },
      { kind: "cup", count: 7, size: 0.54, inner: "#b394de", outer: "#ece1fa", petals: 34 },
      { kind: "tulip", count: 5, size: 0.52, inner: "#593b98", outer: "#8a6cc4" },
    ],
  },
  {
    id: "yours-always",
    salutation: "Yours, always,",
    name: "The Signature",
    title: ["Signed,", "sealed,", "yours."],
    line: "Deep red garden roses, the way every good letter ends.",
    stems: "Garden rose · burgundy ranunculus · ruscus",
    sendFor: "Anniversaries, ordinary Tuesdays",
    card: "“Still. Always.”",
    price: "₹2,250",
    bg: "#f1cdd1",
    dark: false,
    accent: "#a1152e",
    word: "Always",
    ribbon: "#8f1630",
    paper: "#fbefe8",
    flowers: [
      { kind: "cup", count: 12, size: 0.62, inner: "#870d24", outer: "#cb2540", petals: 30, open: 1.05 },
      { kind: "cup", count: 8, size: 0.46, inner: "#560a20", outer: "#96203e", petals: 22, open: 0.9 },
    ],
  },
];

export const heroFlower: FlowerRecipe = {
  kind: "cup",
  count: 1,
  size: 2.3,
  inner: "#cf3f58",
  outer: "#f6b3aa",
  petals: 150,
  open: 1.3,
};
