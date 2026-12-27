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
console.log('Scoring checks passed')
