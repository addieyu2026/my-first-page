# 条理 · 数据结构（D6 定稿）

## 存储
localStorage，存前 JSON.stringify，取后 JSON.parse，取不到用 || '[]' 兜底。
key：schedules（日程数组）/ notes（笔记数组）/ cats（分类数组）

## 日程 schedule[]
{ id, title, plan, done, doneAt, cat, sub, fromProject }
- plan：原计划完成时间，定稿后不改
- doneAt：实际完成日，勾选完成时填
- cat/sub：大类/子类 id

## 笔记 note[]
{ id, type, title, content, cat, sub, createdAt }
- type：'idea' 点子 / 'note' 笔记
- createdAt：记录时间，自动填

## 分类 cats[]
[{ id, name, color, enabled, subs:[{ id, name, enabled }] }]

## 统计口径（铁律）
- 完成率/日程数一律按 plan 日期归集
- doneAt 只记录实际完成日，不参与统计
- 逾期未完成顺延到今天，只影响"今天该做什么"的展示，不改历史统计