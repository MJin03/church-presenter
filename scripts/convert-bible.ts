// 원본 성경 JSON → 우리 프로그램용 JSON으로 변환하는 스크립트
// 실행: npx tsx scripts/convert-bible.ts

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { BOOKS } from '../src/shared/books'

// ---- 원본 데이터 모양 (다운로드한 파일) ----
type SourceBook = {
  book: string
  chapters: { chapter: number; verses: { verse: number; text: string }[] }[]
}

// ---- 우리 데이터 모양 ----
// chapters[장-1][절-1] = 본문  (배열 순서로 장·절을 표현해서 용량 절약)
type OurBook = { id: number; name: string; abbr: string; chapters: string[][] }

const SOURCE = 'data/private/krv-source.json'
const OUTPUT_DIR = 'resources/bible'
const OUTPUT = `${OUTPUT_DIR}/krv.json`

const source: SourceBook[] = JSON.parse(readFileSync(SOURCE, 'utf-8'))

let totalVerses = 0
const books: OurBook[] = BOOKS.map((info) => {
  const src = source.find((b) => b.book === info.key)
  if (!src) throw new Error(`원본에 없는 책: ${info.key}`)

  // 장 번호 순서대로 정렬 후, 각 장의 절을 순서대로 본문 배열로
  const chapters = [...src.chapters]
    .sort((a, b) => a.chapter - b.chapter)
    .map((ch) => {
      const verses = [...ch.verses].sort((a, b) => a.verse - b.verse)
      // 절 번호가 1, 2, 3… 빠짐없이 이어지는지 검사 (홀리뷰어의 '21절 두 번' 같은 문제 방지)
      verses.forEach((v, i) => {
        if (v.verse !== i + 1) throw new Error(`${info.name} ${ch.chapter}장: ${i + 1}절 자리에 ${v.verse}절`)
      })
      totalVerses += verses.length
      return verses.map((v) => v.text.trim())
    })

  return { id: info.id, name: info.name, abbr: info.abbr, chapters }
})

mkdirSync(OUTPUT_DIR, { recursive: true })
writeFileSync(OUTPUT, JSON.stringify({ version: '개역한글', books }))

console.log(`완료: ${books.length}권, ${totalVerses}절 → ${OUTPUT}`)