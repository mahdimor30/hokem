// Hokm (Pik) contract-bid scoring.
// Each team bids a number of tricks ("اعلام") before the hand is played.
//  - won fewer tricks than the bid  -> -(bid * 10)
//  - won exactly the bid            -> +(bid * 10)
//  - won more than the bid          -> (bid * 10) + (extra tricks over the bid)
export const TRICKS_PER_HAND = 13

export const handScore = (bid: number, tricks: number): number => {
  if (tricks < bid) return -(bid * 10)
  if (tricks === bid) return bid * 10
  return bid * 10 + (tricks - bid)
}
