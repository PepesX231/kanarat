// ภาษาอังกฤษ ม.1–ม.6: ไวยากรณ์และคำศัพท์หลักตามระดับชั้น (หนังสือแต่ละโรงเรียนต่างกัน จึงจัดตามหัวข้อไวยากรณ์ที่สอนในชั้นนั้นโดยทั่วไป)
import { qs, type Course } from "./types";

export const ENG: Course[] = [
  { subject: "eng", grade: 1, term: 1, units: [
    { id: "e1-be", title: "Verb to be และ Present Simple", points: ["I am / He, She, It is / You, We, They are", "Present Simple ใช้กับความจริง นิสัย กิจวัตร", "ประธานเอกพจน์บุรุษที่ 3 กริยาเติม s/es (He plays, She watches)", "ปฏิเสธ: do not / does not + กริยาช่องที่ 1"], bank: qs([
      ["She ___ to school every day.", "goes", "go", "going", "gone", "ประธาน she เป็นบุรุษที่ 3 เอกพจน์ เติม es"],
      ["They ___ students.", "are", "is", "am", "be"],
      ["He ___ not like durian.", "does", "do", "is", "are"],
      ["Water ___ at 100°C.", "boils", "boil", "boiling", "is boil", "ความจริงทั่วไปใช้ Present Simple"],
      ["___ you play football?", "Do", "Does", "Are", "Is"],
      ["My cat ___ milk.", "drinks", "drink", "drinking", "are drink"],
    ]) },
    { id: "e1-cont", title: "Present Continuous", points: ["is/am/are + V-ing", "ใช้กับสิ่งที่กำลังทำอยู่ตอนนี้", "คำบอกเวลา: now, at the moment, Look!, Listen!"], bank: qs([
      ["Look! The bus ___.", "is coming", "comes", "come", "came"],
      ["We ___ English now.", "are studying", "study", "studies", "is studying"],
      ["She ___ a book at the moment.", "is reading", "reads", "read", "are reading"],
      ["Listen! Someone ___ the piano.", "is playing", "plays", "play", "played"],
      ["I ___ TV right now.", "am not watching", "don't watching", "not watch", "isn't watching"],
    ]) },
  ] },
  { subject: "eng", grade: 1, term: 2, units: [
    { id: "e1-past", title: "Past Simple", points: ["ใช้กับเหตุการณ์ที่จบไปแล้วในอดีต", "กริยาปกติเติม -ed (played) กริยาอปกติจำรูป (go → went, eat → ate)", "ปฏิเสธ/คำถาม: did + กริยาช่องที่ 1", "คำบอกเวลา: yesterday, last week, ago"], bank: qs([
      ["I ___ to Chiang Mai last year.", "went", "go", "goes", "going"],
      ["She ___ her homework yesterday.", "did", "does", "do", "done"],
      ["Did you ___ breakfast?", "eat", "ate", "eaten", "eats", "หลัง did ใช้กริยาช่องที่ 1"],
      ["They ___ football two days ago.", "played", "play", "plays", "playing"],
      ["We ___ see the movie last night.", "didn't", "don't", "doesn't", "weren't"],
    ]) },
    { id: "e1-cmp", title: "Comparative และ Superlative", points: ["คำสั้น: -er than / the -est (tall, taller, the tallest)", "คำยาว: more ... than / the most ...", "อปกติ: good → better → best, bad → worse → worst"], bank: qs([
      ["An elephant is ___ than a dog.", "bigger", "big", "biggest", "more big"],
      ["This is the ___ book in the library.", "most interesting", "more interesting", "interestinger", "interesting"],
      ["My score is ___ than yours.", "better", "gooder", "best", "more good"],
      ["Mount Everest is the ___ mountain in the world.", "highest", "higher", "high", "most high"],
      ["Today is ___ than yesterday.", "hotter", "hoter", "more hot", "hottest"],
    ]) },
  ] },
  { subject: "eng", grade: 2, term: 1, units: [
    { id: "e2-future", title: "Future: will / be going to", points: ["will + V1: ตัดสินใจทันที คาดเดา สัญญา", "be going to + V1: วางแผนไว้แล้ว หรือเห็นหลักฐานว่าจะเกิด", "Look at the clouds! It's going to rain."], bank: qs([
      ["Look at those dark clouds! It ___ rain.", "is going to", "will", "goes to", "rains"],
      ["I ___ help you with your bag.", "will", "am going", "going to", "helps"],
      ["We ___ visit grandma next Sunday. We bought tickets already.", "are going to", "will to", "go to", "are go"],
      ["I think Thailand ___ win the match.", "will", "is", "going", "wins"],
      ["She ___ study medicine after high school.", "is going to", "going to", "will to", "is go"],
    ]) },
    { id: "e2-modal", title: "Modal verbs", points: ["can = ทำได้, must = ต้อง (กฎ/จำเป็น), should = ควร", "mustn't = ห้าม, don't have to = ไม่จำเป็นต้อง", "modal + V1 ไม่เติม s"], bank: qs([
      ["You ___ wear a helmet when riding a motorcycle. It's the law.", "must", "can", "might", "would"],
      ["You ___ smoke in the hospital.", "mustn't", "don't have to", "should", "can"],
      ["You look tired. You ___ go to bed early.", "should", "mustn't", "can't", "must not"],
      ["She ___ speak three languages.", "can", "cans", "can to", "is can"],
      ["Tomorrow is Saturday. We ___ go to school.", "don't have to", "mustn't", "must", "should"],
    ]) },
  ] },
  { subject: "eng", grade: 2, term: 2, units: [
    { id: "e2-pp", title: "Present Perfect", points: ["has/have + V3", "ประสบการณ์ (ever, never) / ทำเสร็จแล้ว (already, just, yet)", "for + ช่วงเวลา, since + จุดเริ่มต้น"], bank: qs([
      ["I ___ in Bangkok since 2020.", "have lived", "lived", "live", "am living"],
      ["Have you ever ___ sushi?", "eaten", "ate", "eat", "eating"],
      ["She has ___ finished her homework.", "already", "yet", "since", "ago"],
      ["We have known each other ___ five years.", "for", "since", "ago", "from"],
      ["He ___ to Japan twice.", "has been", "have been", "was", "is been"],
    ]) },
    { id: "e2-count", title: "Countable / Uncountable", points: ["นับได้: a/an, many, a few", "นับไม่ได้: much, a little (water, rice, money, information)", "some ใช้ในประโยคบอกเล่า any ใช้ในคำถาม/ปฏิเสธ"], bank: qs([
      ["How ___ water do you drink a day?", "much", "many", "few", "a few"],
      ["There are ___ apples in the box.", "some", "much", "a little", "any"],
      ["I don't have ___ money.", "any", "some", "many", "a few"],
      ["How ___ students are in your class?", "many", "much", "little", "a little"],
      ["Can I have ___ information about the trip?", "some", "a", "many", "an"],
    ]) },
  ] },
  { subject: "eng", grade: 3, term: 1, units: [
    { id: "e3-passive", title: "Passive Voice", points: ["ประธานถูกกระทำ: be + V3 (+ by ...)", "Present: is/are + V3, Past: was/were + V3", "ใช้เมื่อสนใจผลมากกว่าผู้ทำ"], bank: qs([
      ["English ___ all over the world.", "is spoken", "speaks", "is speaking", "spoke"],
      ["This house ___ in 1990.", "was built", "built", "is build", "was build"],
      ["The letters ___ every morning.", "are delivered", "deliver", "are deliver", "delivered"],
      ["The window was broken ___ the boy.", "by", "with", "from", "of"],
      ["Rice ___ in many Asian countries.", "is grown", "grows by", "is grow", "growing"],
    ]) },
    { id: "e3-if", title: "Conditional (If-clause) แบบที่ 0 และ 1", points: ["แบบ 0 (ความจริง): If + Present, Present", "แบบ 1 (เป็นไปได้): If + Present, will + V1", "ห้ามใช้ will ในส่วน if"], bank: qs([
      ["If you heat ice, it ___.", "melts", "will melted", "melted", "melting"],
      ["If it rains tomorrow, we ___ at home.", "will stay", "stayed", "would stayed", "stays will"],
      ["If she ___ hard, she will pass the exam.", "studies", "will study", "studied", "study will"],
      ["We will miss the bus if we ___ now.", "don't leave", "won't leave", "didn't leave", "not leave"],
      ["If you mix red and blue, you ___ purple.", "get", "got", "will got", "getting"],
    ]) },
  ] },
  { subject: "eng", grade: 3, term: 2, units: [
    { id: "e3-rel", title: "Relative Clause", points: ["who = คน, which = สิ่งของ/สัตว์, that = ได้ทั้งสอง (ประโยคเจาะจง)", "whose = เจ้าของ, where = สถานที่"], bank: qs([
      ["The girl ___ sits next to me is my best friend.", "who", "which", "where", "whose"],
      ["This is the phone ___ I bought yesterday.", "which", "who", "whose", "where"],
      ["That's the school ___ my mother teaches.", "where", "which", "who", "whose"],
      ["I have a friend ___ father is a pilot.", "whose", "who", "which", "where"],
      ["The book ___ is on the table is mine.", "that", "who", "whose", "where"],
    ]) },
    { id: "e3-gerund", title: "Gerund และ Infinitive", points: ["enjoy, finish, avoid, mind + V-ing", "want, decide, hope, plan + to V1", "หลังบุพบท (in, at, of, about) ใช้ V-ing"], bank: qs([
      ["I enjoy ___ music.", "listening to", "to listen", "listen", "listened"],
      ["She decided ___ abroad.", "to study", "studying", "study", "studied"],
      ["He is good at ___.", "drawing", "draw", "to draw", "drew"],
      ["Would you mind ___ the door?", "opening", "to open", "open", "opened"],
      ["We hope ___ you again soon.", "to see", "seeing", "see", "saw"],
    ]) },
  ] },
  { subject: "eng", grade: 4, term: 1, units: [
    { id: "e4-tense", title: "Tenses review (Past Continuous / Past Perfect)", points: ["Past Continuous: was/were + V-ing (กำลังทำในอดีต)", "while + Past Continuous, when + Past Simple (เหตุการณ์แทรก)", "Past Perfect: had + V3 (เกิดก่อนอีกเหตุการณ์ในอดีต)"], bank: qs([
      ["I ___ dinner when the phone rang.", "was having", "had", "have had", "am having"],
      ["When we arrived, the movie ___ already started.", "had", "has", "was", "is"],
      ["While she was walking home, it ___ to rain.", "started", "was start", "starts", "has started"],
      ["They ___ TV at 8 p.m. last night.", "were watching", "watched have", "are watching", "had watch"],
      ["By the time he came, I ___ my work.", "had finished", "finished have", "have finished", "was finish"],
    ]) },
  ] },
  { subject: "eng", grade: 4, term: 2, units: [
    { id: "e4-reported", title: "Reported Speech", points: ["เลื่อน tense ถอยหลัง 1 ขั้น: is → was, will → would, can → could", "คำบอกเวลาเปลี่ยน: now → then, tomorrow → the next day", "คำถาม Yes/No ใช้ if/whether"], bank: qs([
      ["He said, \"I am tired.\" → He said that he ___ tired.", "was", "is", "were", "has been"],
      ["She said, \"I will call you.\" → She said that she ___ call me.", "would", "will", "can", "shall"],
      ["\"Do you like coffee?\" he asked. → He asked me ___ I liked coffee.", "if", "that", "what", "do"],
      ["\"I can swim,\" Tom said. → Tom said that he ___ swim.", "could", "can", "could to", "will"],
      ["\"I'm leaving tomorrow.\" → She said she was leaving ___.", "the next day", "tomorrow", "yesterday", "the day before"],
    ]) },
  ] },
  { subject: "eng", grade: 5, term: 1, units: [
    { id: "e5-if23", title: "Conditional แบบที่ 2 และ 3", points: ["แบบ 2 (สมมติตอนนี้): If + Past, would + V1 (If I were you...)", "แบบ 3 (สมมติในอดีต): If + had V3, would have + V3"], bank: qs([
      ["If I ___ rich, I would travel around the world.", "were", "am", "will be", "have been"],
      ["If she had studied harder, she ___ the exam.", "would have passed", "would pass", "will pass", "passed"],
      ["If I were you, I ___ apologize.", "would", "will", "am", "did"],
      ["If we ___ left earlier, we wouldn't have missed the train.", "had", "have", "would", "did"],
      ["What would you do if you ___ a million baht?", "won", "win", "will win", "had won"],
    ]) },
  ] },
  { subject: "eng", grade: 5, term: 2, units: [
    { id: "e5-read", title: "Reading: main idea & vocabulary", points: ["Main idea = ใจความหลักของทั้งย่อหน้า มักอยู่ประโยคแรกหรือท้าย", "เดาความหมายคำศัพท์จากบริบท (context clues)", "Prefix: un-, dis-, im- = ไม่; re- = อีกครั้ง; Suffix -less = ไม่มี, -ful = เต็มไปด้วย"], bank: qs([
      ["\"Careless\" หมายถึง", "ไม่ระมัดระวัง", "ระมัดระวังมาก", "ใส่ใจ", "ดูแลรักษา"],
      ["Prefix \"re-\" ใน \"rewrite\" หมายถึง", "อีกครั้ง", "ไม่", "ก่อน", "มากเกินไป"],
      ["คำใดมีความหมายตรงข้ามกับ \"possible\"", "impossible", "unpossible", "dispossible", "nonpossible"],
      ["Main idea ของย่อหน้าคือ", "ใจความหลักที่ทุกประโยคสนับสนุน", "ประโยคที่ยาวที่สุด", "คำศัพท์ที่ยากที่สุด", "ชื่อผู้เขียน"],
      ["\"Enormous\" มีความหมายใกล้เคียงกับคำใด", "huge", "tiny", "quick", "angry"],
    ]) },
  ] },
  { subject: "eng", grade: 6, term: 1, units: [
    { id: "e6-conn", title: "Connectors และการเขียน", points: ["although / even though + ประโยค = แม้ว่า", "despite / in spite of + คำนาม/V-ing", "however, therefore, moreover ใช้เชื่อมประโยค"], bank: qs([
      ["___ it was raining, we went out.", "Although", "Despite", "Because of", "However"],
      ["___ the bad weather, the game continued.", "Despite", "Although", "Even though", "Because"],
      ["He studied hard. ___, he failed the test.", "However", "Therefore", "Because", "So that"],
      ["She was sick; ___, she stayed at home.", "therefore", "although", "despite", "however"],
      ["The hotel is cheap. ___, it is near the beach.", "Moreover", "However", "Although", "Despite"],
    ]) },
  ] },
  { subject: "eng", grade: 6, term: 2, units: [
    { id: "e6-exam", title: "เตรียมสอบ: คำศัพท์และสำนวน", points: ["Phrasal verbs: look after = ดูแล, give up = เลิก, put off = เลื่อน, run out of = หมด", "Collocations: make a decision, do homework, take a photo", "อ่านคำถามก่อนอ่านบทความ ช่วยหาคำตอบเร็วขึ้น"], bank: qs([
      ["\"Give up\" หมายถึง", "เลิก/ยอมแพ้", "ให้ของขวัญ", "ลุกขึ้น", "ยกขึ้น"],
      ["We have ___ out of milk.", "run", "made", "looked", "given"],
      ["Who will ___ after your dog when you're away?", "look", "take", "give", "put"],
      ["She needs to ___ a decision soon.", "make", "do", "take off", "have to"],
      ["The meeting was ___ off until next week.", "put", "run", "given", "looked"],
    ]) },
  ] },
];
