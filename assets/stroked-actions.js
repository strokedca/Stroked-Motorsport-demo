/* CSP-safe bindings for the original calendar and public controls. */
(()=>{'use strict';
 const actions={
  addEventSponsorRow:(...args)=>addEventSponsorRow(...args),
  changeDateRange:(...args)=>changeDateRange(...args),
  changeEventYear:(...args)=>changeEventYear(...args),
  changeVehicleCategory:(...args)=>changeVehicleCategory(...args),
  changeProvinceSelection:(...args)=>changeProvinceSelection(...args),
  goToday:(...args)=>goToday(...args),
  moveMonth:(...args)=>moveMonth(...args),
  openDayEventDetails:(...args)=>openDayEventDetails(...args),
  openDayEvents:(...args)=>openDayEvents(...args),
  openEvent:(...args)=>openEvent(...args),
  openPastEvents:(...args)=>openPastEvents(...args),
  pickDay:(...args)=>pickDay(...args),
  render:(...args)=>render(...args),
  resetEventSearch:(...args)=>resetEventSearch(...args),
  setView:(...args)=>setView(...args),
  showAllCanada:(...args)=>showAllCanada(...args),
  showAllEventDates:(...args)=>showAllEventDates(...args),
  showMoreEvents:(...args)=>showMoreEvents(...args),
  showWholeProvince:(...args)=>showWholeProvince(...args),
  tab:(...args)=>tab(...args),
  toggleProvince:(...args)=>toggleProvince(...args),
  v47CalendarFile:(...args)=>v47CalendarFile(...args),
  v47Directions:(...args)=>v47Directions(...args),
  v47FollowClub:(...args)=>v47FollowClub(...args),
  v47FollowClubFromEvent:(...args)=>v47FollowClubFromEvent(...args),
  v47FollowEvent:(...args)=>v47FollowEvent(...args),
  v47Report:(...args)=>v47Report(...args),
  v47ShareEvent:(...args)=>v47ShareEvent(...args)
 };
 function run(node,source){
  if(source==="this.closest('.event-sponsor-row').remove()"){node.closest('.event-sponsor-row')?.remove();return;}
  const close=/^document\.getElementById\('(dayEventsDialog|detailsDialog)'\)\.close\(\)$/.exec(source);
  if(close){document.getElementById(close[1])?.close();return;}
  const club=/^v47FollowClub\(decodeURIComponent\('([^']*)'\)\)$/.exec(source);
  if(club){try{v47FollowClub(decodeURIComponent(club[1]));}catch{}return;}
  const call=/^([A-Za-z][A-Za-z0-9_]*)\((.*)\)$/.exec(source);
  if(!call||!Object.hasOwn(actions,call[1]))return;
  let args=[];
  if(call[2]){
   const strings=/^'([^']*)'(?:,'([^']*)')?$/.exec(call[2]);
   if(strings)args=strings[2]===undefined?[strings[1]]:[strings[1],strings[2]];
   else if(/^-?[0-9]+$/.test(call[2]))args=[Number(call[2])];
   else return;
  }
  actions[call[1]](...args);
 }
 for(const type of ['click','dblclick','change','input'])document.addEventListener(type,event=>{
  const node=event.target?.closest?.('[data-stroked-'+type+']');
  if(!node||node.disabled||event.defaultPrevented||typeof node['on'+type]==='function')return;
  run(node,node.getAttribute('data-stroked-'+type)||'');
 });
})();
