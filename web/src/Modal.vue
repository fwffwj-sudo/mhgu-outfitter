<script setup lang="ts">
import {onMounted,ref} from 'vue'
import {X} from 'lucide-vue-next'
defineProps<{title:string}>()
const emit=defineEmits<{close:[]}>()
const el=ref<HTMLDialogElement>()
onMounted(()=>el.value?.showModal())
</script>
<template><dialog ref="el" @cancel.prevent="emit('close')" @click.self="emit('close')"><section>
<header class="flex"><h2>{{title}}</h2><button class="icon" aria-label="关闭" @click="emit('close')"><X/></button></header>
<slot/>
</section></dialog></template>
