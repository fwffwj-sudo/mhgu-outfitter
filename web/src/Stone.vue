<script setup lang="ts">
import {db} from './data'
defineProps<{id:number}>()
const colors=['#228873','#a36047','#6867a2','#a6752d','#4886a3']
function tint(id:number){
 const t=db.jewels[id].skills[0][0]
 return colors[({71:0,75:2,70:3,18:1,35:4,36:0} as Record<number,number>)[t]??t%5]
}
</script>
<template>
    <svg viewBox="0 0 32 36" class="stone" :style="{color:tint(id)}" aria-hidden="true">
     <path fill="currentColor" d="M16 1 29 10V25L16 35 3 25V10Z"/>
     <path fill="#fff" opacity=".47" d="M16 2v7l-7 5-5-4Z"/>
     <path fill="#fff" opacity=".27" d="m16 2 12 8-5 4-7-5ZM4 10l5 4v8l-5 3Z"/>
     <path fill="#193833" opacity=".38" d="M16 34 4 25l5-3 7 5 7-5 5 3Z"/>
     <path fill="none" stroke="#fffc" stroke-width=".9" d="M16 8.5 23 14v8l-7 5-7-5v-8Z"/>
     <path fill="#fff" opacity=".92" d="m15 11 1 4 4 1-4 1-1 4-1-4-4-1 4-1Z"/>
    </svg>
</template>
