import {shadowResult} from '../lib/shadow-score.mjs'
import {sampleTimes} from '../src/review.js'
import assert from 'node:assert/strict'
import {assess,instructions} from '../lib/coaching.mjs'
function review(scores,frames=[1,4,7,11],clearAction=true){
 const phases={}
 Object.keys({setup:1,movement:1,execution:1,finish:1}).forEach((k,i)=>{
 phases[k]={rating:scores[i],frame:frames[i],observation:'Example',cue:'Cue'}
 })
 return assess({clearAction,phases,priority:'execution',drill:'Drill',check:'Goal',limitation:'Refilm'},'Shadow Training')
}
assert.equal(review([4,3,2,4]).score,65)
assert.equal(review([5,5,5,5]).score,100)
assert.equal(review([0,0,0,0]).score,0)
assert.equal(review([5,4,3,-1]).score,80)
assert.equal(review([3,3,-1,3]).score,null)
assert.equal(review([5,-1,3,-1]).score,null)
assert.equal(review([5,5,5,5],[1,1,1,1]).score,null)
assert.equal(review([5,5,5,5],[1,2,3,4],false).moments.length,0)
assert.equal(review([5,5,5,5],[1,2,13,4]).score,null)
for(const name of ['Shadow Training','Overall technique','Overhead stroke','Serve','Footwork','Net play'])assert.ok(instructions(name).includes('execution'))
const incomplete=review([4,3,-1,4])
assert.equal(shadowResult(incomplete).partial,73)
assert.equal(shadowResult({...incomplete,focus:undefined,title:'Shadow Training · March'}).partial,73)
assert.equal(shadowResult({...incomplete,focus:'Serve'}),null)
assert.equal(shadowResult(review([4,4,4,3])),null)
assert.equal(shadowResult(review([-1,3,4,-1])).partial,70)
assert.equal(shadowResult(review([-1,0,0,-1])).partial,0)
assert.equal(shadowResult(review([4,-1,-1,5])).partial,null)
assert.equal(shadowResult(review([-1,-1,5,-1])).partial,null)
assert.equal(shadowResult(review([5,5,5,5],[1,1,1,1])).partial,null)
assert.equal(shadowResult(review([5,5,5,5],[1,4,7,11],false)).partial,null)
const original=sampleTimes(2,5)
for(const time of [2,2.01,3.7,4.999]){
 const samples=sampleTimes(2,5,time)
 assert.equal(samples.length,12)
 assert.ok(samples.includes(time))
 assert.ok(samples.every((t,i)=>t>=2&&t<5&&(!i||t>samples[i-1])))
}
assert.deepEqual(sampleTimes(2,5,5),original)
assert.deepEqual(sampleTimes(2,5,null),original)
console.log('Scoring and reach sampling checks passed')
