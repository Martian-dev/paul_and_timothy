import { createFileRoute } from "@tanstack/react-router";
import { courseHref, learningEnabled } from "@/lib/learning";
import bibleImg from "@/assets/course-bible.jpg";
import {
  ArrowRight,
  Award,
  BookOpen,
  Check,
  ChevronDown,
  Clock3,
  Compass,
  HeartHandshake,
  Users,
} from "lucide-react";
import equipmentImg from "@/assets/pttc-equipment.webp";
import mentorshipImg from "@/assets/pttc-mentorship.webp";
import communityImg from "@/assets/pttc-community-learning.webp";
import callingImg from "@/assets/pttc-purpose-calling.webp";
import { MentorCTA } from "@/components/MentorCTA";

export const Route = createFileRoute("/courses/")({ component: CoursesPage });

const courses = [
  {
    title: "Bible Explosion",
    slug: "bible-exposition",
    category: "Module One",
    desc: "A fast, guided journey through all 66 books from Genesis to Revelation, until the whole story fits together.",
    sessions: "10 days · 15 videos · 10 quizzes",
    image: bibleImg,
  },
  {
    title: "Kingdom Shakers (Knowing Your Call)",
    slug: "kingdom-shakers",
    category: "Module Two",
    desc: "Discover your calling, understand how God has designed you, and take your first real step into ministry.",
    sessions: "10 days · 10 sessions",
    image: callingImg,
  },
];

const skillGroups = [
  {
    icon: BookOpen,
    title: "Biblical foundations",
    description:
      "Read, understand, and apply Scripture with greater confidence in everyday ministry.",
  },
  {
    icon: Compass,
    title: "Calling & discernment",
    description:
      "Recognise your spiritual gifts and turn a sense of calling into a clear next step.",
  },
  {
    icon: Users,
    title: "Leadership in practice",
    description: "Plan, communicate, mentor, and serve people with wisdom, courage, and care.",
  },
  {
    icon: HeartHandshake,
    title: "Gospel-centred care",
    description:
      "Listen well, share truth graciously, and support people through real-life questions.",
  },
];

const faqs = [
  {
    question: "How do I access a course?",
    answer: learningEnabled
      ? "Open Bible Explosion to see the syllabus and enrollment status. Once enrolled, sign in and choose My Courses to pick up where you left off."
      : "Explore the module outline and talk to a mentor about joining the next course.",
  },
  {
    question: "How long does each module take?",
    answer:
      "Bible Explosion has 15 video lessons and 10 quizzes across 10 days. Kingdom Shakers is a separate 10-day course coming soon.",
  },
  {
    question: "Do I need previous ministry experience?",
    answer:
      "No. You can begin here whether you’re exploring your calling or already serving in ministry.",
  },
  {
    question: "Will I receive a certificate?",
    answer: learningEnabled
      ? "For Bible Explosion, finish the required lessons, pass each quiz and submit the requested feedback. Then confirm the name to print on your certificate in My Courses."
      : "Bible Explosion includes a certificate after you finish the required lessons, quizzes and feedback.",
  },
  {
    question: "Are the courses online?",
    answer:
      "Bible Explosion is an online course. You can also find in-person training under Upcoming Events.",
  },
];

function CoursesPage() {
  return (
    <div className="min-h-screen bg-background pt-20 md:pt-[104px]">
      <main>
        <section className="relative isolate overflow-hidden bg-primary text-white">
          <img
            src={communityImg}
            alt=""
            fetchPriority="high"
            className="absolute inset-y-0 right-0 -z-20 h-full w-full object-cover object-center md:w-[64%]"
          />
          <div className="absolute inset-0 -z-10 bg-linear-to-r from-primary via-primary/85 to-primary/35 md:via-primary md:via-[38%] md:to-transparent" />
          <div className="mx-auto max-w-7xl px-6 py-10 md:py-14">
            <p className="flex items-center gap-3 text-[13px] font-semibold uppercase tracking-[.2em] text-teal">
              <span className="h-px w-9 bg-current" />
              Courses
            </p>
            <h1 className="mt-5 max-w-2xl text-[clamp(2.25rem,4.2vw,3.75rem)] font-medium leading-[1.08]">
              Get trained.
              <br />
              Get equipped.
              <br />
              <span className="text-teal">Get sent.</span>
            </h1>
            <p className="mt-5 max-w-md text-[17px] leading-relaxed text-white/85">
              Build a daily rhythm of Bible study and discover how your gifts can serve your church
              and community.
            </p>
          </div>
        </section>
        <section
          id="course-catalog"
          aria-label="Course catalog"
          className="mx-auto grid max-w-7xl scroll-mt-28 gap-7 px-6 py-12 md:grid-cols-2 md:py-16"
        >
          {courses.map((course) => {
            const soon = course.slug === "kingdom-shakers";
            return (
              <a
                key={course.slug}
                href={courseHref(course.slug)}
                className="hover-lift group flex flex-col overflow-hidden rounded-3xl border border-border/60 bg-card shadow-card"
              >
                <div className="relative aspect-[2.2] overflow-hidden">
                  <img
                    src={course.image}
                    alt=""
                    className="size-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  {soon && (
                    <span className="absolute left-5 top-5 rounded-full bg-background px-4 py-2 text-[13px] font-semibold text-primary">
                      Coming soon
                    </span>
                  )}
                </div>
                <div className="flex flex-1 flex-col p-6 sm:p-8">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] sm:text-[14px]">
                    <span className="text-[12px] font-semibold uppercase tracking-[.18em] text-[#146c65]">
                      {course.category}
                    </span>
                    <span className="inline-flex items-center gap-2 text-muted-foreground">
                      <Clock3 className="size-4" />
                      {course.sessions}
                    </span>
                  </div>
                  <h2 className="mt-4 text-[24px] font-medium text-primary sm:text-3xl">
                    {course.title}
                  </h2>
                  <p className="mt-3 flex-1 text-[16px] leading-relaxed text-muted-foreground">
                    {course.desc}
                  </p>
                  <span
                    className={`mt-7 inline-flex min-h-11 w-fit items-center gap-3 rounded-full px-6 text-[16px] font-semibold ${soon ? "border border-border text-primary" : "bg-primary text-primary-foreground"}`}
                  >
                    {soon ? "Preview course" : "Explore course"}
                    <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                  </span>
                </div>
              </a>
            );
          })}
        </section>
        <section className="bg-primary px-6 py-20 text-white md:py-28">
          <div className="mx-auto max-w-7xl">
            <div className="max-w-3xl">
              <div className="text-xs font-semibold uppercase tracking-[.22em] text-teal">
                What you will gain
              </div>
              <h2 className="mt-4 text-4xl font-medium leading-tight md:text-5xl">
                Training that moves from{" "}
                <em className="text-teal not-italic">understanding to action.</em>
              </h2>
              <p className="mt-5 max-w-2xl leading-relaxed text-white/70">
                Each pathway combines biblical grounding with practical ministry skills you can use
                in your church, family, workplace, and community.
              </p>
            </div>
            <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {skillGroups.map((skill) => (
                <article
                  key={skill.title}
                  className="rounded-3xl border border-white/15 bg-white/7 p-6"
                >
                  <div className="grid h-12 w-12 place-items-center rounded-2xl bg-teal/15 text-teal">
                    <skill.icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-5 text-xl font-medium">{skill.title}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-white/65">{skill.description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="px-6 py-20 md:py-28">
          <div className="mx-auto grid max-w-7xl gap-12 lg:grid-cols-[1fr_1fr] lg:items-center">
            <div
              className="relative overflow-hidden rounded-[2rem] bg-cream p-6 shadow-soft sm:p-10"
              aria-label="Paul and Timothy Training Centre certificate preview"
              role="img"
            >
              <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full border-[28px] border-teal/15" />
              <div className="relative border border-primary/15 bg-background px-6 py-12 text-center shadow-card sm:px-12">
                <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-primary text-teal">
                  <Award className="h-7 w-7" />
                </div>
                <p className="mt-6 text-[10px] font-semibold uppercase tracking-[.3em] text-teal-deep">
                  Paul & Timothy Training Centre
                </p>
                <p className="mt-5 font-serif text-3xl text-primary sm:text-4xl">
                  Certificate of Completion
                </p>
                <div className="mx-auto mt-6 h-px max-w-xs bg-border" />
                <p className="mt-5 text-sm text-muted-foreground">
                  Awarded on completion of an eligible training pathway
                </p>
                <div className="mt-8 flex items-end justify-between gap-4 text-[10px] uppercase tracking-[.16em] text-muted-foreground">
                  <span className="border-t border-border px-4 pt-2">Course leader</span>
                  <span className="border-t border-border px-4 pt-2">Date awarded</span>
                </div>
              </div>
            </div>
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[.22em] text-teal-deep">
                <span className="h-px w-8 bg-teal-deep" /> Certification
              </div>
              <h2 className="mt-5 text-4xl font-medium leading-tight text-primary md:text-5xl">
                Complete the pathway.{" "}
                <em className="text-teal-deep not-italic">Mark the milestone.</em>
              </h2>
              <p className="mt-6 max-w-xl leading-relaxed text-muted-foreground">
                To earn your Bible Explosion certificate, watch the lessons, pass all ten quizzes
                and submit the requested feedback. Confirm the name you want on your certificate
                before downloading it.
              </p>
              <ul className="mt-7 space-y-3 text-sm text-foreground/80">
                {[
                  "Your name as you want it printed",
                  "Course title and date of completion",
                  "A PDF you can download again",
                ].map((benefit) => (
                  <li key={benefit} className="flex items-start gap-3">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-teal-deep" />
                    {benefit}
                  </li>
                ))}
              </ul>
              <a
                href={courseHref("bible-exposition")}
                className="mt-8 inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-7 text-sm font-semibold text-primary-foreground transition hover:-translate-y-0.5 hover:shadow-card focus:outline-none focus:ring-2 focus:ring-ring"
              >
                Explore Bible Explosion <ArrowRight className="h-4 w-4" />
              </a>
            </div>
          </div>
        </section>

        <section className="px-6 py-20 md:py-28">
          <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[.85fr_1.15fr] lg:items-center">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[.22em] text-teal-deep">
                <span className="h-px w-8 bg-teal-deep" /> Our purpose
              </div>
              <h2 className="mt-5 text-4xl font-medium leading-tight text-primary md:text-5xl">
                Raised to share the Gospel.{" "}
                <em className="text-teal-deep not-italic">Equipped to fulfil your call.</em>
              </h2>
              <p className="mt-6 max-w-xl leading-relaxed text-muted-foreground">
                "And the things you have heard me say in the presence of many witnesses entrust to
                reliable people who will also be qualified to teach others."{" "}
                <span className="font-semibold text-primary">2 Timothy 2:2</span>
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {[
                { image: mentorshipImg, label: "Mentorship" },
                { image: equipmentImg, label: "Equipment" },
                { image: communityImg, label: "Community learning" },
                { image: callingImg, label: "Purpose & calling" },
              ].map((item) => (
                <figure
                  key={item.label}
                  className="group relative aspect-[4/3] overflow-hidden rounded-3xl bg-primary"
                >
                  <img
                    src={item.image}
                    alt={item.label}
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                  />
                  <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-primary/85 to-transparent px-5 pb-5 pt-12 text-lg font-medium text-white">
                    {item.label}
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-cream px-6 py-20 md:py-28">
          <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[.8fr_1.2fr]">
            <div>
              <div className="text-xs font-semibold uppercase tracking-[.22em] text-teal-deep">
                Frequently asked questions
              </div>
              <h2 className="mt-4 text-4xl font-medium leading-tight text-primary md:text-5xl">
                What to know <em className="text-teal-deep not-italic">before you begin.</em>
              </h2>
              <p className="mt-5 max-w-md leading-relaxed text-muted-foreground">
                Find quick answers about course access, timing, experience, and certification.
              </p>
            </div>
            <div className="space-y-3">
              {faqs.map((faq, index) => (
                <details
                  key={faq.question}
                  className="group rounded-2xl border border-border/60 bg-card shadow-sm"
                  open={index === 0}
                >
                  <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 px-6 py-4 text-left text-lg font-medium text-primary marker:content-none">
                    <span>{faq.question}</span>
                    <ChevronDown className="h-5 w-5 shrink-0 text-teal-deep transition-transform group-open:rotate-180" />
                  </summary>
                  <p className="px-6 pb-6 text-sm leading-relaxed text-muted-foreground">
                    {faq.answer}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>
        <MentorCTA />
      </main>
    </div>
  );
}
