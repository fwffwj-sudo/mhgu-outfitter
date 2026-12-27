<script setup lang="ts">
import type {Slot} from './engine'
defineProps<{part:Slot|'crest'}>()
</script>
<template>
<svg viewBox="0 0 48 48" aria-hidden="true" class="badge" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round" stroke="currentColor" fill="var(--base,#659383)">
<g v-if="part==='crest'" fill="currentColor" stroke="none">
<path fill-rule="evenodd" d="M24 0 46 24 24 48 2 24Zm0 5L7 24l17 19 17-19Z"/>
<path d="m24 10 4 10 11-5-6 10-5 2-4 12-4-12-5-2-6-10 11 5Zm-1 13v4h2v-4Z" fill-rule="evenodd"/><path d="m5 6 11 6-4 4ZM43 6l-11 6 4 4Z"/>
</g>
<g v-else-if="part==='weapon'">
<path d="M12 31 33 6l10-2-2 10-23 23Z"/><path fill="#f7ead0" d="M43 4 15 34l3 3 23-23Z"/><path fill="#cf9b46" d="M4 40 15 29l4 4L8 44H4ZM5 29l5-5 14 14-5 5-1-5-8-8Z"/><path d="m17 25 6-5m-2 10 9-9"/>
</g>
<g v-else-if="part==='head'">
<path d="M9 33V19Q11 7 24 7t15 12v14l-7 6-8 3-8-3Z"/><path fill="#24463e" d="m10 19 14 5 14-5-4 14-10 6-10-6Z"/><path fill="#ddb66b" d="m12 24 9 3 1 4-8-2Zm24 0-9 3-1 4 8-2Z M16 20 6 15 3 5l8 7 10 3 3-10 3 10 10-3 8-7-3 10-10 5-8 6Z"/>
<path d="M11 29 8 39l10-1-1-5Zm26 0 3 10-10-1 1-5ZM24 26l-3 12 3 4 3-4Z"/>
</g>
<g v-else-if="part==='chest'">
<path d="m12 9 6-3q6 8 12 0l6 3 2 15-4 6 2 9-12 4-12-4 2-9-4-6Z"/><path fill="#305c52" d="m11 14 13 7 13-7-4 20-9 5-9-5Z"/>
<path d="m16 7-8 4-5 11 9 3 7-10Zm16 0 8 4 5 11-9 3-7-10ZM13 22l11 6 11-6-2 7-9 5-9-5Z"/>
<path fill="#edc374" d="m17 9 7 5 7-5-2 9-5 5-5-5Zm0 22 7 4 7-4-1 6-6 3-6-3Z"/>
</g>
<g v-else-if="part==='arms'">
<path d="m11 29 9-13 2-10 20 8-8 6-7 13-1 7-13 3-8-7Z"/><path fill="#31594f" d="m9 32 4-7 14 6-1 9-13 3-8-7Z"/><path d="m13 22 4-7 16 8-2 7Z M21 10l1-6 21 7-7 7Z"/>
<path fill="#dfb265" d="m16 15 3-5 19 8-5 6ZM10 27l2-5 18 8-3 5Z"/><path d="m8 38 4-4m1 7 4-5m2 5 3-4"/>
</g>
<g v-else-if="part==='waist'">
<path d="M10 9h28l-1 8 7 18-11 5-9-6-9 6-11-5 7-18Z"/><path fill="#31594f" d="m8 25 13-4-6 12-11 2Zm32 0-13-4 6 12 11 2ZM11 12h26v6H11Z"/>
<path d="M17 17h14l1 17-8 9-8-9Z"/><path fill="#eac06e" d="m15 11 9-5 9 5-9 9Zm5 11 4 3 4-3-4 14Z"/>
</g>
<g v-else-if="part==='legs'">
<path d="m10 6 13 2-2 12-5 19H4l1-6 6-5 2-9Zm16 3 15-2-4 14 1 17-6 5H18l1-6 8-7 1-9Z"/>
<path fill="#31594f" d="M10 28l7 3-1 8H4l1-6Zm16 2 11 4 1 4-6 5H18l1-6Z"/>
<path fill="#e1b567" d="m9 6 15 1-2 6-6 3-6-4Zm16 3 18-3-3 8-7 4-7-3Z"/>
<path d="m14 18 6 3m8-1 9-1m-8 5 7-1"/>
</g>
<g v-else><path d="M23 15Q6 3 24 4t1 11" fill="none"/><path fill="#e7b46f" d="m24 10 15 11-4 15-11 8-11-8-4-15Z"/>
<path fill="#338071" d="m24 14 11 9-11 16-11-16Z"/><path fill="#ade0c2" d="M24 14v14l-11-5Zm0 14 11-5-11 16Z"/></g>
</svg>
</template>
