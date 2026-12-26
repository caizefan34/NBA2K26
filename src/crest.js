// Fallback for environments without an SVG decoder. The normal UI and court
// use the official identifiers embedded at build time from src/emblems.
export const art={
 NYK:"M25 43V32H31V25H38V35H42V25H47V17H53V25H58V34H62V21H69V29H75V43ZM48 13H52V19H48Z",
 LAL:"M25 42L51 15L66 30H56L51 25L36 42ZM44 42L56 31H74L63 42ZM20 42L32 29H39L27 42Z",
 GSW:"M22 42L35 20L49 42H42L35 31L29 42ZM42 25L50 14L58 25L50 37ZM51 42L65 20L78 42H71L65 31L58 42Z",
 BOS:"M50 42L42 35L33 37L26 29L34 22L43 24L42 20L50 14L58 20L57 24L66 22L74 29L67 37L58 35ZM47 26V32H53V26Z",
 MIA:"M26 42L42 27L40 35L53 15L54 28L65 19L60 34L75 26L66 42H56L50 34L41 42Z",
 DEN:"M20 42L40 17L51 31L59 20L80 42H70L59 30L51 41L40 27L29 42ZM37 42L40 36L44 42Z",
 SAS:"M50 14L57 26L73 23L63 34L69 42L51 36L32 42L38 34L27 23L43 26ZM47 28L50 33L54 28Z",
 OKC:"M35 20H62L47 30H67L41 44L49 34H28ZM24 24H34L30 30H20ZM68 20H76L69 26H61Z",
 CHI:"M20 17L32 27L42 24L50 29L58 24L68 27L80 17L75 31L63 36L58 43H42L37 36L25 31ZM38 31L45 36V32ZM62 31L55 32V36Z",
 BKN:"M25 20H35L49 34L64 20H75L53 42H46ZM40 20H60L50 29Z",
 MIL:"M24 17L35 24V16L42 24V30L50 35L58 30V23L65 16V25L76 17L71 31L60 35L54 42H46L40 35L29 31Z",
 ATL:"M22 20L47 25L50 19L55 25L78 20L68 31L58 32L51 43L43 33L33 31ZM47 28L51 32L54 28Z",
 PHX:"M23 41L30 37L23 31L33 30L30 21L41 26L43 15L50 24L58 15L60 25L70 20L67 29L78 30L70 36L77 41H61A11 11 0 0 0 39 41Z",
 HOU:"M32 38L33 28L43 26L50 13L57 26L67 28L68 38L59 34H41ZM44 38H56L50 44Z",
 DAL:"M23 42L35 24H46L33 42ZM38 42L54 18H67L50 42ZM56 42L68 26H78L67 42Z",
 MIN:"M26 17L41 23L50 19L59 23L74 17L68 33L57 42H43L32 33ZM36 27L44 36L46 32ZM64 27L54 32L56 36Z",
 CLE:"M23 39L63 17L72 18L52 33L73 30L62 42H49L44 37ZM24 25L34 18L42 22L32 29Z",
 DET:"M23 23H33V18H49V23H43V28H55V23H51V18H68V23H77V36H67V41H51V36H56V32H43V36H49V41H33V36H23Z",
 IND:"M22 22H45L41 28H28ZM24 33H40L35 40H20ZM51 19H78L65 40H42ZM56 26L52 33H61L65 26Z",
 CHA:"M20 19L43 25L47 34L31 31ZM80 19L57 25L53 34L69 31ZM42 37H58L50 44ZM44 19L50 17L56 19L50 28Z",
 ORL:"M35 41L44 29L26 26L43 23L49 14L55 23L75 25L58 30L66 42L50 35ZM23 40L35 32L31 40Z",
 PHI:"M25 41V34H75V41ZM33 30V23H68V30ZM43 20L50 13L57 20Z",
 TOR:"M25 21L37 18L30 43ZM41 21L55 15L46 43ZM58 21L73 19L61 43Z",
 WAS:"M20 42L25 33H38L42 42ZM44 42L47 19L50 14L53 19L56 42ZM58 42L62 33H75L80 42ZM33 21H39V27H33ZM61 21H67V27H61Z",
 LAC:"M20 37H78L68 43H30ZM30 33L48 14V33ZM53 15L69 33H53Z",
 MEM:"M26 24L33 16L40 22L50 20L60 22L67 16L74 24L68 30V37L58 43H42L32 37V30ZM38 28L44 33V28ZM62 28H56V33ZM46 36L50 40L54 36Z",
 NOP:"M20 22L40 27L50 15L60 27L80 22L65 35L55 34L50 43L45 34L35 35ZM46 27L50 33L54 27Z",
 POR:"M22 38L44 17H54L29 42ZM39 42L63 18H73L49 42ZM58 42L76 25L78 33L69 42Z",
 SAC:"M24 20L41 29L50 14L59 29L76 20L70 38H30ZM32 40H68V44H32Z",
 UTA:"M23 42L36 22H44L36 34H45L58 14H66L57 30H66L72 21L78 23L67 42Z"
};
const logos=typeof __COURTLINE_MARKS__==="undefined"?{}:__COURTLINE_MARKS__;
const rendered=new Map();
let ready;
// Rasterise each primary mark once. Measure the nontransparent area rather
// than assuming that the publisher's 400-unit view boxes have equal padding.
export function prepareMarks(){
  if(ready)return ready;
  const sheet=document.createElement("canvas");
  sheet.width=sheet.height=128;
  const c=sheet.getContext("2d",{willReadFrequently:true});
  ready=Promise.all(Object.entries(logos).map(async ([id,url])=>{
    const image=new Image(1024,1024);
    image.src=url;
    try{
      await image.decode();
      c.clearRect(0,0,128,128);
      c.drawImage(image,0,0,128,128);
      const data=c.getImageData(0,0,128,128).data;
      let x0=128,x1=0,y0=128,y1=0;
      for(let i=0;i<128*128;i++)if(data[i*4+3]>20){
        const x=i%128,y=i>>7;
        x0=Math.min(x0,x);x1=Math.max(x1,x+1);y0=Math.min(y0,y);y1=Math.max(y1,y+1);
      }
      if(x1<=x0||y1<=y0)return;
      rendered.set(id,{image,ax:(x0+x1)/256,ay:(y0+y1)/256,width:(x1-x0)/128,height:(y1-y0)/128});
    }catch{ /* Retain the local geometric insignia if an SVG cannot decode. */ }
  }));
  return ready;
}
export function drawMark(c,id,x,y,w,h=w){
  const mark=rendered.get(id);
  if(!mark)return false;
  const size=Math.min(w/mark.width,h/mark.height);
  c.drawImage(mark.image,x-size*mark.ax,y-size*mark.ay,size,size);
  return true;
}
export function crest(club){
 const id=club.id;
 if(logos[id])return `<img aria-hidden="true" class="crest" alt="" draggable="false" src="${logos[id]}">`;
 return `<svg aria-hidden="true" focusable="false" viewBox="0 0 100 100" class="crest">
 <path fill="#090d17" d="M50 1L94 15V53Q90 81 50 99Q10 81 6 53V15Z"/>
 <path fill="var(--trim)" stroke="#fff" stroke-opacity=".76" stroke-width="2" d="M50 5L90 18V52Q86 78 50 94Q14 78 10 52V18Z"/>
 <path fill="var(--team)" d="M50 10L85 21V52Q81 73 50 89Q19 73 15 52V21Z"/>
 <path fill="#fff" fill-opacity=".12" d="M15 21L50 10L77 19L23 68L15 53Z"/>
 <path fill="#fff" fill-rule="evenodd" d="${art[id]||art.GSW}"/>
 <path fill="#0b0f18" d="M5 46L95 42L90 69L9 73Z"/>
 <path fill="#fff" fill-opacity=".12" d="M6 46L94 43L93 49L7 64Z"/>
 <path fill="#fff" d="M44 77L50 84L56 77Z"/>
 <text x="50" y="66" text-anchor="middle" fill="#fff" transform="skewY(-2)" font-family="Barlow,Impact,sans-serif" font-size="26" font-weight="800" letter-spacing=".75">${id}</text></svg>`;
}
