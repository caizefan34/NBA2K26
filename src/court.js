// All simulation and render positions are in metres. Keep the registration
// of the basket, arc, lane, baseline and scorer's marks in one coordinate system.
export const FT=.3048,IN=FT/12;
export const LENGTH=47*FT,WIDTH=25*FT;
export const BOARD=LENGTH-4*FT,RIM=BOARD-15*IN,HEIGHT=10*FT;
export const ARC=23.75*FT,CORNER=22*FT;
export const LANE=8*FT,CIRCLE=6*FT,FOUL=BOARD-15*FT;
export const RESTRICTED=4*FT,STRIPE=2*IN;
export const ELBOW=RIM-Math.sqrt(ARC*ARC-CORNER*CORNER);

// ARC and CORNER are the outside edges. Inset the centre of the painted line
// so that the line itself still belongs to the two-point area.
export const INK_ARC=ARC-STRIPE*.5,INK_CORNER=CORNER-STRIPE*.5;
export const INK_TURN=RIM-Math.sqrt(INK_ARC**2-INK_CORNER**2);
export const INK_ANGLE=Math.asin(INK_CORNER/INK_ARC);
// A shot's location in this simulation is the grounded player's position,
// frozen on release. Protect exact on-line values from hypot roundoff.
export const outsideThree=(dx,z)=>Math.hypot(dx,z)>ARC+1e-8||Math.abs(z)>CORNER+1e-8;

export function diagram(){
  const b=LENGTH-RIM,board=LENGTH-BOARD,ft=LENGTH-FOUL,el=LENGTH-ELBOW;
  return `<g transform="translate(80,0) scale(10)" stroke-width=".065">
    <rect x="${-WIDTH}" width="${2*WIDTH}" height="${2*LENGTH}"/>
    <path d="M${-WIDTH} ${LENGTH}H${WIDTH}M${-LANE} 0V${ft}H${LANE}V0 M${-CORNER} 0V${el}A${ARC} ${ARC} 0 0 0 ${CORNER} ${el}V0 M${-3*FT} ${board}H${3*FT}"/>
    <circle cy="${b}" r="${9*IN}" stroke="#f5f0de" stroke-width=".09"/>
    <circle cy="${ft}" r="${CIRCLE}"/><circle cy="${LENGTH}" r="${CIRCLE}"/>
    <path d="M${-RESTRICTED} ${board}V${b}A${RESTRICTED} ${RESTRICTED} 0 0 0 ${RESTRICTED} ${b}V${board}"/>
  </g>`;
}
