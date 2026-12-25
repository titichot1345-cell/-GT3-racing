import { driveRival } from './ai.js?v=hybrid-r3';
import { STEP } from '../physics/engine.js';
import { vehicleFor } from '../physics/vehicles.js';
import { newTiming, recordCrossings } from './timing.js?v=hybrid-r3';

export const eventMode=value=>['sprint','qualifying','championship'].includes(value)?value:'sprint';
// AI qualifying runs the actual route-following controller over a flying lap,
// alone on track. No arbitrary lap-time multiplier or random ranking.
export function qualifyGrid(course, fleet, playerTime, difficulty='normal', weatherGrip=1) {
  const times=[Number.isFinite(playerTime)&&playerTime>0?playerTime:Infinity];
  for(let index=1;index<fleet.length;index++){
    const spec=vehicleFor(fleet[index].title);
    const car={spec,speedAt:course.speedPlan(spec),distance:-6,offset:0,lane:0,speed:0,spin:0,timing:newTiming(),finish:null};
    for(let i=0;i<600/STEP&&car.finish===null;i++){
      const from=car.distance;
      driveRival(course,car,[car],index,weatherGrip,STEP,difficulty);
      recordCrossings(car,from,(i+1)*STEP,course.length,1,STEP);
    }
    times.push(car.timing.best??Infinity);
  }
  const order=times.map((_,i)=>i).sort((a,b)=>times[a]-times[b]||a-b);
  return {times,order,position:order.indexOf(0)+1};
}

export const calendar=Object.freeze(['albert','monza','silverstone']);
export const pointsByPlace=Object.freeze([25,18,15,12,10,8,6,4,2,1]);
export function createChampionship(startCircuit, entryCount){
  const start=Math.max(0,calendar.indexOf(startCircuit));
  return { tracks:[...calendar.slice(start),...calendar.slice(0,start)],round:0,results:[],
    points:Array(entryCount).fill(0),wins:Array(entryCount).fill(0) };
}
export function scoreRound(series,order,finished=order){
  if(series.round!==series.results.length||series.round>=series.tracks.length)return false;
  if(order.length!==series.points.length||new Set(order).size!==order.length||
     order.some(i=>!Number.isInteger(i)||i<0||i>=series.points.length))return false;
  const eligible=new Set(finished);
  const awarded=series.points.map(()=>0);
  order.forEach((entry,place)=>{
    if(!eligible.has(entry))return;
    awarded[entry]=pointsByPlace[place]??0;
    if(place===0)series.wins[entry]++;
    series.points[entry]+=awarded[entry];
  });
  series.results.push({track:series.tracks[series.round],order:[...order],awarded});
  return true;
}
export function championshipStandings(series){
  return series.points.map((_,i)=>i).sort((a,b)=>series.points[b]-series.points[a]||series.wins[b]-series.wins[a]||a-b);
}
export function nextRound(series){
  if(series.results.length!==series.round+1||series.round+1>=series.tracks.length)return false;
  series.round++;return true;
}
