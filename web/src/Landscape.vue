<script setup lang="ts">
// Deterministic variations for the pines along the ridge.
const wave=(i:number)=>(Math.sin(i*983.31)*.5+.5)
</script>
<template>
<svg class="ridge" viewBox="0 0 950 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <defs>
    <linearGradient id="sky" x1="0" y1=".6" x2="1" y2="0">
      <stop stop-color="#28655d"/><stop offset=".6" stop-color="#81aba0"/><stop offset="1" stop-color="#39766e"/>
    </linearGradient>
    <linearGradient id="haze">
      <stop stop-color="#143f39"/><stop offset=".37" stop-color="#144239" stop-opacity=".86"/><stop offset=".68" stop-color="#154941" stop-opacity=".02"/><stop offset="1" stop-color="#163e34" stop-opacity=".27"/>
    </linearGradient>
    <path id="pine" d="M0 0l-4 14 2-1-6 12 4-2-8 13 6-2-9 15 7-3-10 14 15-4v9h6v-9l15 4-10-14 7 3-9-15 6 2-8-13 4 2-6-12 2 1Z"/>
  </defs>
  <path fill="url(#sky)" d="M0 0H950V180H0Z"/>
  <g fill="none" stroke="#f6dda1" opacity=".52">
    <circle cx="623" cy="74" r="56"/><circle cx="623" cy="74" r="65" stroke-dasharray="1 5"/>
  </g>
  <circle fill="#f9dc95" cx="623" cy="74" r="46"/>
  <path d="M375 82L538 75l-38-3 105-2-51-4 159-6-62-3 4-1 116 2v20L535 90Z" fill="#f6ebc6" opacity=".4"/>
  <path fill="#6c9687" d="M290 133l52-77 44 19 57-51 15 14 7-2 29 34 22-9 40 26 23-19 22 14 20-5 22 11 42-36 19 6 17-16 52 35 75-22L950 140v40H290Z"/>
  <path fill="#c0cbae" d="M414 51l29-27 15 14 7-2 29 34-33-24 1 9-18-21-2 9-7-4ZM552 91l27-23 22 14-22-8-6 10 1-6ZM655 80l30-28 19 6 17-16 33 23-34-16-13 18-20-8 2 6Z"/>
  <path fill="#467a71" d="M140 90l188-70 57 40 24-4 36 30 43-10 21 19 34-7 54 19 21-9 27-5 21-13 36 4 36-27 21-6 45-50 48 53 18-5 80 49v82H140Z"/>
  <path fill="#7ea392" d="M740 57l19-6 45-50 48 53-43-32-6 17-4-19-20 25-7-1-9 12Z"/>
  <path fill="#285d54" d="M210 39l188 23 50 31 57 7 90 29 83-27 59-8 75-27 48 28 90-60v145H210Z"/>
  <g fill="#215449"><use v-for="i in 68" :key="i" href="#pine" :transform="'translate('+(349+i*9)+' '+(123-Math.abs(i-26)*1.4-25*wave(i))+') scale('+(0.16+wave(i)*0.4)+')'"/></g>
  <path fill="#174a40" d="M240 74l183 27 117 29 90 17 75-24 104-10 141-39v106H240Z"/>
  <g fill="#113b33"><path d="M377 112l176 35 97 20 115-29 79-25 106-26v93H377Z"/>
  <use v-for="i in 36" :key="i" href="#pine" :transform="'translate('+(355+i*17)+' '+(158-Math.abs(i-17)*3-43*wave(i))+') scale('+(0.21+wave(i)*0.75)+')'"/>
  <use href="#pine" transform="translate(884 18) scale(1.75)"/><use href="#pine" transform="translate(928 -28) scale(2.5)"/><use href="#pine" transform="translate(422 45) scale(1.65)"/></g>
  <path fill="#1c4940" d="M534 39q8 0 12 4 5-8 15-8-9 3-14 12-5-6-13-8M521 52q5-1 9 2 5-6 11-5-6 3-10 8Z M679 27q8 0 11 3 3-5 10-4-6 2-10 8Z"/>
  <path fill="url(#haze)" d="M0 0H950V180H0Z"/>
</svg>
</template>
