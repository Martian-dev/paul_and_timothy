export const MINISTRY_CALLING_SECTIONS = [
  {
    key: "children",
    letter: "A",
    title: "Children",
    subtitle: "0–12 Years",
    questions: [
      "I naturally enjoy spending time with children and helping them learn and grow.",
      "When I hear about children who are neglected, abused, poor, or unreached, I feel deeply burdened.",
      "Teaching children about Jesus and helping them become lifelong followers of Christ excites me.",
    ],
  },
  {
    key: "teenagers",
    letter: "B",
    title: "Teenagers",
    subtitle: "13–19 Years",
    questions: [
      "I enjoy listening to teenagers and helping them navigate the challenges of adolescence.",
      "I feel burdened for teenagers struggling with identity, peer pressure, addiction, emotional pain, or broken families.",
      "I desire to mentor teenagers and help them become committed followers and leaders for Christ.",
    ],
  },
  {
    key: "youth",
    letter: "C",
    title: "Youth",
    subtitle: "20–35 Years",
    questions: [
      "I enjoy mentoring young adults as they make important decisions about career, relationships, and purpose.",
      "I feel burdened for young adults who are searching for purpose, direction, or freedom from life's struggles.",
      "I desire to equip young adults to become spiritually mature disciples and leaders.",
    ],
  },
  {
    key: "women",
    letter: "D",
    title: "Women",
    subtitle: "Ministry to women",
    questions: [
      "I have a deep compassion for women facing emotional, family, social, or spiritual challenges.",
      "I enjoy encouraging, mentoring, and helping women grow in Christ.",
      "I desire to see women healed, empowered, and equipped to fulfill God's purpose.",
    ],
  },
  {
    key: "men",
    letter: "E",
    title: "Men",
    subtitle: "Ministry to men",
    questions: [
      "I enjoy encouraging and mentoring men to become godly leaders in their homes, workplaces, and churches.",
      "I feel burdened for men who are struggling with addiction, brokenness, loneliness, or spiritual weakness.",
      "I desire to help men grow into mature disciples who influence others for Christ.",
    ],
  },
  {
    key: "couples",
    letter: "F",
    title: "Married Couples",
    subtitle: "Marriage & family",
    questions: [
      "I enjoy helping husbands and wives build healthy, Christ-centered marriages.",
      "I feel burdened when I see marriages hurting because of conflict, poor communication, or family challenges.",
      "I desire to strengthen families by equipping couples with biblical principles for marriage and parenting.",
    ],
  },
  {
    key: "seniors",
    letter: "G",
    title: "Senior Citizens",
    subtitle: "Honouring the elders",
    questions: [
      "I enjoy spending time with senior citizens, listening to their stories, and encouraging them.",
      "I feel burdened for elderly people who are lonely, neglected, grieving, or spiritually searching.",
      "I desire to help senior citizens continue growing in Christ and finish their race faithfully.",
    ],
  },
] as const;

export const TYPE_OF_CALL_QUESTIONS = [
  "I desire to use my everyday occupation, family responsibilities, relationships, and available time to serve God.",
  "I have a strong and persistent conviction that God is calling me to make Christian ministry my primary vocation.",
  "I see my workplace or profession as an opportunity to demonstrate Christ and influence people for the Gospel.",
  "I experience joy and fulfilment when serving God through hospitality, encouragement, relationships, practical service, or caring for others.",
  "I am willing to surrender my career plans, ambitions, and personal goals if God clearly calls me into full-time ministry.",
  "I desire to remain in or pursue a profession while intentionally using it as a platform for Christian ministry.",
  "I believe I can faithfully serve God alongside my present occupation, studies, family, or other regular responsibilities.",
  "I feel that God is placing a deep & continuing burden to preach, teach, evangelise, disciple, shepherd, or serve for a people who live far off.",
  "I can support myself financially through my profession while also actively engaging in Christian ministry.",
  "I see my daily responsibilities as opportunities to represent Christ rather than as separate from my Christian service.",
  "I am willing to make significant sacrifices, including financial or lifestyle changes, even to resign my job to obey God's call to ministry.",
  "My professional skills and workplace relationships give me regular opportunities to reach people who may not ordinarily attend church.",
] as const;

export const APEST_QUESTIONS = [
  "You often find yourself starting new initiatives or organisations from scratch.",
  "When you see injustice or moral compromise, you feel compelled to speak up immediately.",
  "You naturally look for opportunities to share your beliefs and convictions with others.",
  "People often seek you out for emotional support and guidance.",
  "You enjoy breaking down complex concepts into understandable parts.",
  "You're energised by creating systems and structures that others can build upon.",
  "You have a strong sense of what needs to change in organisations or communities.",
  "You find it easy to adapt your communication style to connect with different audiences.",
  "You're deeply concerned about the personal growth and well-being of others.",
  "You love researching and discovering new insights about familiar topics.",
  "You're comfortable challenging traditional ways of doing things to pioneer new approaches.",
  "You can often sense underlying problems before they become apparent to others.",
  "You're energised by helping others discover and embrace new ideas or beliefs.",
  "You naturally create environments where people feel safe and accepted.",
  "You find fulfilment in helping others develop their understanding and skills.",
  "You see opportunities and possibilities where others see obstacles.",
  "You feel a strong responsibility to speak truth, even when it's uncomfortable.",
  "You're good at persuading others and building enthusiasm for ideas or causes.",
  "You're patient with people's growth process and celebrate small victories.",
  "You have a gift for making complex information accessible and practical.",
] as const;

export const APEST_FINAL_QUESTION =
  "In a group setting, which role do you naturally gravitate toward?";

export const MINISTRY_CALLING_SCALE = [
  { value: 1, label: "Strongly Disagree" },
  { value: 2, label: "Disagree" },
  { value: 3, label: "Neutral" },
  { value: 4, label: "Agree" },
  { value: 5, label: "Strongly Agree" },
] as const;

export const TYPE_OF_CALL_SCALE = [
  { value: 1, label: "Not at all true of me" },
  { value: 2, label: "Slightly true of me" },
  { value: 3, label: "Sometimes true / Unsure" },
  { value: 4, label: "Mostly true of me" },
  { value: 5, label: "Very true of me" },
] as const;

export const APEST_SCALE = [
  { value: 0, label: "Not at all" },
  { value: 1, label: "Somewhat" },
  { value: 2, label: "In every way" },
] as const;

export const MINISTRY_CALLING_MAX_SCORE = 15;
export const TYPE_OF_CALL_MAX_SCORE = 20;
export const APEST_MAX_SCORE = 10;

export function ministryCallingBandFor(score: number) {
  if (score >= 13)
    return {
      label: "Very Strong Calling",
      note: "This people group may be your primary ministry assignment.",
    };
  if (score >= 10)
    return {
      label: "Strong Interest",
      note: "You have significant passion and potential to serve this group.",
    };
  if (score >= 7)
    return {
      label: "Moderate Interest",
      note: "You may enjoy serving this group occasionally or alongside another ministry.",
    };
  return {
    label: "Not a Primary Focus",
    note: "This may not be your primary ministry focus at this time.",
  };
}

export function typeOfCallBandFor(score: number): { label: string; text: string } {
  if (score >= 16)
    return {
      label: "Strong Indication",
      text: "Your responses show a strong indication toward this type of calling. Continue seeking God through prayer, Scripture, wise counsel, and practical opportunities to serve.",
    };
  if (score >= 11)
    return {
      label: "Possible Indication",
      text: "Your responses show some evidence of this type of calling. Spend more time discerning your gifts, desires, opportunities, and God's direction.",
    };
  if (score >= 6)
    return {
      label: "Limited Indication",
      text: "Some aspects of this calling may be present, but your responses currently show limited evidence that this is your primary calling.",
    };
  return {
    label: "Little Indication",
    text: "Your responses show little indication toward this type of calling at this stage. This does not mean God cannot lead you differently in the future.",
  };
}
