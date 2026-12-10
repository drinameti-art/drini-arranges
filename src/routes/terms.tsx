import { createFileRoute } from "@tanstack/react-router";
import { PageShell } from "@/components/drini/TopBar";
import { CONTACT_EMAIL, LegalPage, type LegalSection } from "@/components/drini/Legal";

export const Route = createFileRoute("/terms")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "Terms of use · DriniArranges" },
      { name: "description", content: "How DriniArranges may be used, and who owns the arrangements." },
      { property: "og:title", content: "Terms of use · DriniArranges" },
      { property: "og:description", content: "How DriniArranges may be used, and who owns the arrangements." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Terms,
});

const en: LegalSection[] = [
  { h: "Sheet Music Shop", p: ["The Shop offers sheet music PDFs made by Drini AI / DriniArranges for a one-time payment through Creem, our merchant of record. Downloads become available in your account after payment is verified. A purchase permits personal use, printing and performance subject to the product's stated rights and licence; it does not permit resale or redistribution of the PDF. Licensed works include a licence note on the product page. Digital-download refunds are explained in our refund policy and do not limit statutory rights."] },
  { h: "About these terms", p: ["DriniArranges is a web app where Drini, an AI assistant, writes music arrangements from a description, a recording or uploaded sheet music. By using it you agree to these terms. If you do not agree, please do not use the app."] },
  { h: "Your account and plans", p: ["The free plan includes 3 arrangements a month. Paid plans (Pro, €29.99 a week for 15 arrangements a week; Studio, €59.99 a month for 30 arrangements a month) will be offered when payments open. Prices include the arrangements listed for each plan; unused arrangements do not carry over to the next week or month. Cancelling and refunds are explained in the refund policy."] },
  { h: "Music you upload", p: ["You may only upload, describe or record music that you have the right to use: your own compositions, music in the public domain, or music you have permission to arrange. You are responsible for what you upload.", "When you tick \"I have the right to arrange this piece\", you confirm that you own the music, hold a licence to arrange it (for example through ArrangeMe) or have the rights holder's permission. You are responsible for that confirmation and for how you use the arrangement. Without it, Drini arranges the closest public-domain piece instead of a copyrighted song.", "Do not upload material you are not allowed to copy, share or adapt."] },
  { h: "Arrangements you create", p: ["Arrangements of your own music or of public-domain music are yours to use, print, perform and share. An arrangement of someone else's copyrighted work may need the permission of its rights holder before you perform it in public, record it, publish it or sell it.", "Scores made with DriniArranges carry the label \"© DriniArranges\" at the bottom of the page. Please keep it when you share or print them."] },
  { h: "AI results", p: ["Arrangements are written by an AI and checked automatically, but they can still contain mistakes in notes, ranges, harmony or notation. Check every arrangement before using it in lessons, rehearsals or performances."] },
  { h: "Fair use of the service", p: ["Do not misuse the app: no attempts to get around the free limit, to overload the service, or to use it for anything unlawful."] },
  { h: "No warranty, limited liability", p: ["The app is provided \"as is\", without warranties of any kind. To the extent the law allows, DriniArranges is not liable for indirect losses or for losses caused by using or not being able to use the app."] },
  { h: "Changes and contact", p: ["These terms may change as the app grows; the date at the top shows the latest version.", `Questions: ${CONTACT_EMAIL}`] },
];

const sq: LegalSection[] = [
  { h: "Dyqani i partiturave", p: ["Dyqani ofron partitura PDF të krijuara nga Drini AI / DriniArranges me pagesë të vetme përmes Creem, shitësit tonë zyrtar. Shkarkimet hapen në llogarinë tënde pasi verifikohet pagesa. Blerja lejon përdorimin personal, printimin dhe interpretimin sipas të drejtave dhe licencës së produktit; nuk lejon rishitjen ose rishpërndarjen e PDF-së. Veprat e licencuara kanë shënimin e licencës në faqen e produktit. Rimbursimet për shkarkimet digjitale shpjegohen në politikën e rimbursimit dhe nuk kufizojnë të drejtat ligjore."] },
  { h: "Për këto kushte", p: ["DriniArranges është një aplikacion ku Drini, një asistent me inteligjencë artificiale, shkruan aranzhime muzikore nga një përshkrim, një incizim ose partitura e ngarkuar. Duke e përdorur, pranon këto kushte. Nëse nuk i pranon, të lutem mos e përdor aplikacionin."] },
  { h: "Llogaria dhe paketat", p: ["Paketa falas përfshin 3 aranzhime në muaj. Paketat me pagesë (Pro, 29,99 € në javë për 15 aranzhime në javë; Studio, 59,99 € në muaj për 30 aranzhime në muaj) do të ofrohen kur të hapen pagesat. Aranzhimet e papërdorura nuk kalojnë në javën apo muajin tjetër. Anulimi dhe rimbursimet shpjegohen te politika e rimbursimit."] },
  { h: "Muzika që ngarkon", p: ["Mund të ngarkosh, përshkruash ose incizosh vetëm muzikë që ke të drejtë ta përdorësh: kompozimet e tua, muzikë në domenin publik ose muzikë për të cilën ke leje ta aranzhosh. Ti je përgjegjës për atë që ngarkon.", "Kur shënon \"Kam të drejtë ta aranzhoj këtë pjesë\", konfirmon se muzika është jotja, se ke licencë për ta aranzhuar (p.sh. përmes ArrangeMe) ose leje nga mbajtësi i të drejtave. Ti je përgjegjës për këtë konfirmim dhe për mënyrën si e përdor aranzhimin. Pa të, Drini aranzhon pjesën më të afërt nga domeni publik në vend të një kënge me të drejta autori.", "Mos ngarko material që nuk të lejohet ta kopjosh, ta shpërndash ose ta përpunosh."] },
  { h: "Aranzhimet që krijon", p: ["Aranzhimet e muzikës sate ose të muzikës në domenin publik janë të tuat për t'i përdorur, printuar, interpretuar dhe shpërndarë. Aranzhimi i një vepre të mbrojtur me të drejta autori mund të kërkojë lejen e mbajtësit të të drejtave para se ta interpretosh publikisht, ta incizosh, ta botosh ose ta shesësh.", "Partiturat e krijuara me DriniArranges kanë shënimin \"© DriniArranges\" në fund të faqes. Të lutem mbaje kur i shpërndan ose i printon."] },
  { h: "Rezultatet e inteligjencës artificiale", p: ["Aranzhimet i shkruan një AI dhe kontrollohen automatikisht, por mund të kenë gabime në nota, regjistra, harmoni ose notacion. Kontrollo çdo aranzhim para se ta përdorësh në mësim, prova ose koncert."] },
  { h: "Përdorimi i drejtë", p: ["Mos e keqpërdor aplikacionin: pa përpjekje për të anashkaluar kufirin falas, për ta mbingarkuar shërbimin ose për ta përdorur për diçka të paligjshme."] },
  { h: "Pa garanci, përgjegjësi e kufizuar", p: ["Aplikacioni ofrohet \"siç është\", pa asnjë garanci. Për aq sa e lejon ligji, DriniArranges nuk mban përgjegjësi për humbje të tërthorta ose për humbje nga përdorimi apo pamundësia e përdorimit të aplikacionit."] },
  { h: "Ndryshime dhe kontakt", p: ["Këto kushte mund të ndryshojnë ndërsa aplikacioni rritet; data lart tregon versionin e fundit.", `Pyetje: ${CONTACT_EMAIL}`] },
];

function Terms() {
  return (
    <PageShell>
      <LegalPage title={{ en: "Terms of use", sq: "Kushtet e përdorimit" }} en={en} sq={sq} />
    </PageShell>
  );
}
