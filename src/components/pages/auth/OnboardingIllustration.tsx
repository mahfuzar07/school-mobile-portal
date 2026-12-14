import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

export function OnboardingIllustration() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 340 280" fill="none">
      <Circle cx="275" cy="52" r="34" fill="#FFF2E6" />
      <Circle cx="63" cy="211" r="29" fill="#E8F3FC" />
      <Path d="M43 227c15-17 37-25 64-25h128c25 0 47 9 63 25v16H43v-16Z" fill="#EAF0F8" />

      <Rect x="75" y="91" width="190" height="136" rx="18" fill="white" stroke="#E7EBF2" strokeWidth="2" />
      <Path d="m64 101 106-66 106 66H64Z" fill="#F97316" />
      <Path d="M91 98h158v128H91z" fill="#FFF6ED" />
      <Rect x="144" y="150" width="52" height="76" rx="10" fill="#1B2A4A" />
      <Circle cx="170" cy="185" r="3" fill="#FDBA74" />
      <Rect x="106" y="122" width="25" height="27" rx="6" fill="#BAE3F6" />
      <Rect x="209" y="122" width="25" height="27" rx="6" fill="#BAE3F6" />
      <Path d="M118.5 122v27m100.5-27v27" stroke="white" strokeWidth="2" />

      <Rect x="39" y="154" width="42" height="55" rx="8" fill="#E0F2FE" stroke="#BAE3F6" strokeWidth="2" />
      <Path d="M48 169h24M48 177h18M48 185h21" stroke="#0EA5E9" strokeWidth="3" strokeLinecap="round" />
      <Rect x="258" y="159" width="44" height="57" rx="8" fill="#FFF2CC" stroke="#FCD34D" strokeWidth="2" />
      <Path d="M267 174h25M267 183h19M267 192h22" stroke="#E99B16" strokeWidth="3" strokeLinecap="round" />

      <Circle cx="65" cy="75" r="16" fill="#FDBA9A" />
      <Path d="M49 75c0-12 8-21 18-21 9 0 15 7 15 17-5-5-11-7-18-7-4 5-9 8-15 11Z" fill="#7C3F35" />
      <Path d="M48 95c8-9 26-9 34 0l8 38H42l6-38Z" fill="#0EA5E9" />
      <Path d="m52 101 13 12 13-12 5 32H47l5-32Z" fill="#EAF7FE" />
      <Path d="m65 113 7 5-7 15-7-15 7-5Z" fill="#F97316" />
      <Path d="M51 132h29l6 51H47l4-51Z" fill="#1B2A4A" />
      <Path d="m50 182-8 28h18l6-28m3 0 7 28h18l-9-28" fill="#1B2A4A" />

      <Path d="m255 55 24-8 24 8-24 8-24-8Z" fill="#1B2A4A" />
      <Path d="M263 60v13c9 8 23 8 32 0V60l-16 6-16-6Z" fill="#F97316" />
      <Path d="M303 56v17" stroke="#1B2A4A" strokeWidth="2" strokeLinecap="round" />
      <Circle cx="303" cy="76" r="3" fill="#F97316" />
    </Svg>
  );
}
