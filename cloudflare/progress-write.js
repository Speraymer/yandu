export async function commitProgress(db,user,kind,id,data,base,now){
  const args=[user,kind,id,JSON.stringify(data),now];
  // A legacy client may initialize an empty record, but cannot replace a saved one.
  if(base==null || base===0){
    return db.prepare('INSERT INTO progress(user_id,kind,item_id,data,updated_at) VALUES (?,?,?,?,?) ON CONFLICT(user_id,kind,item_id) DO NOTHING RETURNING updated_at')
      .bind(...args).first();
  }
  return db.prepare('UPDATE progress SET data=?,updated_at=max(updated_at+1,?) WHERE user_id=? AND kind=? AND item_id=? AND updated_at=? RETURNING updated_at')
    .bind(args[3],now,user,kind,id,base).first();
}
