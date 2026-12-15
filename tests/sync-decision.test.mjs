import test from 'node:test';
import assert from 'node:assert/strict';
import {decideSync} from '../sync-decision.mjs';
const state={online:true,remoteKnown:true,localHash:'a',remoteHash:'a',remoteRevision:'r1',baseline:{revision:'r1',hash:'a'},localHasData:true};
const cases=[
 ['offline',{online:false},'offline'],
 ['backend failure',{remoteKnown:false},'stop'],
 ['first backup',{baseline:null,remoteRevision:null,remoteHash:null},'confirm-first-upload'],
 ['replacement device',{baseline:null,localHash:'empty',localHasData:false},'confirm-first-restore'],
 ['new device already has data',{baseline:null,localHash:'b'},'conflict'],
 ['identical',{},'mark-synced'],
 ['local edit',{localHash:'b'},'upload-conditional'],
 ['remote edit',{remoteHash:'b',remoteRevision:'r2'},'restore-clean'],
 ['different concurrent edits',{localHash:'b',remoteHash:'c',remoteRevision:'r2'},'conflict'],
 ['missing remote',{remoteRevision:null,remoteHash:null},'missing-remote'],
 ['same revision changed content',{remoteHash:'b'},'inconsistent-remote'],
 ['same concurrent edits',{localHash:'b',remoteHash:'b',remoteRevision:'r2'},'mark-synced'],
 ['remote revision changed but content unchanged',{localHash:'b',remoteRevision:'r2'},'upload-conditional']
];
for (const [name,delta,expected] of cases) test(name,()=>assert.equal(decideSync({...state,...delta}),expected));
