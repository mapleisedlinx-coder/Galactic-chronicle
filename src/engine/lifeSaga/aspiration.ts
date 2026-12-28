import type { CharacterState as Life } from '../types';
import type { Story } from '../lifeStories';
import { hasActionPoints, spendActionPoint } from '../actionPoints';
import { careerJourneys, type Profession } from './catalog';
import { book, enabled, note, stats } from './state';

export const youthDreams:Partial<Record<Profession,{label:string;activity:string}>>={
  medical:{label:'Care for people',activity:'Learn basic wellness and empathy with a school tutor.'},
  research:{label:'Discover new knowledge',activity:'Complete an age-appropriate library project.'},
  technical:{label:'Build and invent',activity:'Make an age-safe model in the school workshop.'},
  commerce:{label:'Create a business someday',activity:'Plan a pretend shop with classroom tokens.'},
  logistics:{label:'Connect distant worlds',activity:'Arrange a classroom delivery puzzle.'},
  service:{label:'Perform and welcome others',activity:'Prepare a school performance together.'},
  civic:{label:'Serve my community',activity:'Organize a classroom discussion and community project.'},
  flight:{label:'Explore the stars',activity:'Study star charts and build a model shuttle.'},
  military:{label:'Help during emergencies',activity:'Study teamwork and take part in a school welfare project.'},
  force:{label:'Understand the Force',activity:'Reflect on the galaxy and the value of patience.'},
};
export function chooseAspiration(s:Life,p:Profession):Life {
  const d=youthDreams[p];
  if(!enabled(s)||s.age<8||s.age>15||book(s).aspiration||!d||(p==='force'&&!s.forceSensitive))return s;
  const ap=spendActionPoint(s,'saga:childhood:aspiration:'+p);if(!ap.allowed)return s;
  const state=stats(ap.state,{[careerJourneys[p].stat]:2});
  return note({...state,storySaga:{...book(s),aspiration:p,aspirationYear:s.currentYear}},
    'What I want to become',d.activity+' '+d.label+' is now your dream; it supports readiness if you choose that profession later. It never grants a job or changes age requirements.');
}
export function aspirationStories(s:Life):Story[]{
  if(!enabled(s)||s.age<8||s.age>15||book(s).aspiration||!hasActionPoints(s))return [];
  return [{id:'saga-aspiration',title:'What do you want to become?',text:'Your teacher offers a safe school project connected to a future dream. You can still change careers as an adult.',priority:3,choices:Object.entries(youthDreams).filter(([p])=>p!=='force'||s.forceSensitive).map(([p,d])=>({id:p,label:d.label,detail:'1 AP · '+d.activity+' · later readiness bonus',run:()=>chooseAspiration(s,p as Profession)}))}];
}
