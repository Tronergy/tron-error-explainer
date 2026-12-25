// Generated from errors.json by scripts/generate.mjs. Do not edit.
import type { Table } from './types.js'

export const table: Table = {
  "javaTronCommit": "d0c6f76fc811345e82d0567b61f4528156345ab5",
  "rows": [
    {
      "id": "broadcast.SUCCESS",
      "group": "broadcast",
      "code": "SUCCESS",
      "meaning": "One node accepted the transaction. It is not in a block yet, and the contract call can still fail.",
      "cause": "Accepted is not the same as confirmed.",
      "mayHaveLanded": "possible",
      "nextStep": "check_status_first",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/framework/src/main/java/org/tron/core/Wallet.java#L606-L611"
    },
    {
      "id": "broadcast.SIGERROR.not_in_permission",
      "group": "broadcast",
      "code": "SIGERROR",
      "match": [
        {
          "contains": [
            "is signed by ",
            "but it is not contained of permission."
          ]
        }
      ],
      "meaning": "The key that signed may not sign for this sender. The node refused the transaction.",
      "cause": "The message says 'is signed by ... but it is not contained of permission.': the address that the node calculated from the signature is not in the sender's permission. If two different transactions show the same address, you use the wrong key. If they show different addresses, the bytes changed after signing or the wrong hash was signed.",
      "mayHaveLanded": "no",
      "nextStep": "fix_request",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/chainbase/src/main/java/org/tron/core/capsule/TransactionCapsule.java#L253-L257"
    },
    {
      "id": "broadcast.SIGERROR.missing",
      "group": "broadcast",
      "code": "SIGERROR",
      "match": [
        {
          "contains": [
            "miss sig or contract"
          ]
        }
      ],
      "meaning": "The transaction has no signature. The node refused it.",
      "cause": "The message says 'miss sig or contract': the signature list or the contract list is empty.",
      "mayHaveLanded": "no",
      "nextStep": "fix_request",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/chainbase/src/main/java/org/tron/core/capsule/TransactionCapsule.java#L616-L619"
    },
    {
      "id": "broadcast.SIGERROR.size",
      "group": "broadcast",
      "code": "SIGERROR",
      "match": [
        {
          "contains": [
            "Signature size is "
          ]
        }
      ],
      "meaning": "A signature has the wrong length. The node refused the transaction.",
      "cause": "The message says 'Signature size is ...'. A TRON signature has 65 bytes, which is 130 hex characters.",
      "mayHaveLanded": "no",
      "nextStep": "fix_request",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/framework/src/main/java/org/tron/core/Wallet.java#L522-L531"
    },
    {
      "id": "broadcast.SIGERROR",
      "group": "broadcast",
      "code": "SIGERROR",
      "match": [
        {
          "contains": [
            "Validate signature error: "
          ]
        }
      ],
      "distinctive": true,
      "meaning": "The signature is not valid for this transaction. The node refused it.",
      "cause": "Wrong key, or something changed raw_data after signing. Set expiration, memo and fee limit first, then sign last.",
      "mayHaveLanded": "no",
      "nextStep": "fix_request",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/framework/src/main/java/org/tron/core/Wallet.java#L613-L617"
    },
    {
      "id": "broadcast.CONTRACT_VALIDATE_ERROR.sender_missing",
      "group": "broadcast",
      "code": "CONTRACT_VALIDATE_ERROR",
      "match": [
        {
          "contains": [
            "account [",
            "] does not exist"
          ]
        },
        {
          "contains": [
            "ontract validate error : account does not exist"
          ]
        }
      ],
      "meaning": "The sender account is not active on this network. The node refused the request.",
      "cause": "The message says 'account [T...] does not exist'. It names the sender. Older nodes give no address: 'contract validate error : account does not exist'. Receiving USDT does not activate an address. It needs TRX or an account creation first. Also check that you use the right network.",
      "mayHaveLanded": "no",
      "nextStep": "fix_request",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/chainbase/src/main/java/org/tron/core/db/BandwidthProcessor.java#L133-L137"
    },
    {
      "id": "broadcast.CONTRACT_VALIDATE_ERROR.no_owner",
      "group": "broadcast",
      "code": "CONTRACT_VALIDATE_ERROR",
      "match": [
        {
          "contains": [
            "Validate TransferContract error, no OwnerAccount."
          ]
        }
      ],
      "meaning": "The sender account of the TRX transfer is not active on this network.",
      "cause": "The message says 'Validate TransferContract error, no OwnerAccount.'. Only the sender matters here, the recipient may be new.",
      "mayHaveLanded": "no",
      "nextStep": "fix_request",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/actuator/src/main/java/org/tron/core/actuator/TransferActuator.java#L116-L119"
    },
    {
      "id": "broadcast.CONTRACT_VALIDATE_ERROR.trx_balance",
      "group": "broadcast",
      "code": "CONTRACT_VALIDATE_ERROR",
      "match": [
        {
          "contains": [
            "Validate TransferContract error, balance is not sufficient."
          ]
        }
      ],
      "meaning": "The sender has too little TRX for this transfer.",
      "cause": "The message says 'Validate TransferContract error, balance is not sufficient.'. The balance must cover the amount and the fee, for example the fee for a new recipient account.",
      "mayHaveLanded": "no",
      "nextStep": "fix_request",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/actuator/src/main/java/org/tron/core/actuator/TransferActuator.java#L157-L163"
    },
    {
      "id": "broadcast.CONTRACT_VALIDATE_ERROR.to_self",
      "group": "broadcast",
      "code": "CONTRACT_VALIDATE_ERROR",
      "match": [
        {
          "contains": [
            "Cannot transfer TRX to yourself."
          ]
        }
      ],
      "meaning": "Sender and recipient are the same address.",
      "cause": "The message says 'Cannot transfer TRX to yourself.'.",
      "mayHaveLanded": "no",
      "nextStep": "fix_request",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/actuator/src/main/java/org/tron/core/actuator/TransferActuator.java#L111-L113"
    },
    {
      "id": "broadcast.CONTRACT_VALIDATE_ERROR.zero_amount",
      "group": "broadcast",
      "code": "CONTRACT_VALIDATE_ERROR",
      "match": [
        {
          "contains": [
            "Amount must be greater than 0."
          ]
        }
      ],
      "meaning": "The TRX amount is zero or negative.",
      "cause": "The message says 'Amount must be greater than 0.'. This often comes from rounding. Amounts are whole sun, 1 TRX is 1,000,000 sun.",
      "mayHaveLanded": "no",
      "nextStep": "fix_request",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/actuator/src/main/java/org/tron/core/actuator/TransferActuator.java#L122-L125"
    },
    {
      "id": "broadcast.CONTRACT_VALIDATE_ERROR.no_contract",
      "group": "broadcast",
      "code": "CONTRACT_VALIDATE_ERROR",
      "match": [
        {
          "contains": [
            "Smart contract is not exist."
          ]
        },
        {
          "contains": [
            "No contract or not a valid smart contract"
          ]
        },
        {
          "contains": [
            "No contract or not a smart contract"
          ]
        }
      ],
      "meaning": "There is no smart contract at this address on this network.",
      "cause": "The message says 'Smart contract is not exist.', 'No contract or not a valid smart contract' or 'No contract or not a smart contract'. Check that the contract address and the network match.",
      "mayHaveLanded": "no",
      "nextStep": "fix_request",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/framework/src/main/java/org/tron/core/Wallet.java#L3326-L3331"
    },
    {
      "id": "broadcast.CONTRACT_VALIDATE_ERROR.fee_limit",
      "group": "broadcast",
      "code": "CONTRACT_VALIDATE_ERROR",
      "match": [
        {
          "contains": [
            "feeLimit must be >= 0 and <= "
          ]
        }
      ],
      "meaning": "The fee limit is negative or above the network maximum.",
      "cause": "The message says 'feeLimit must be >= 0 and <= ...' and gives the maximum in sun.",
      "mayHaveLanded": "no",
      "nextStep": "fix_request",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/actuator/src/main/java/org/tron/core/actuator/VMActuator.java#L529-L533"
    },
    {
      "id": "broadcast.CONTRACT_VALIDATE_ERROR.no_estimate",
      "group": "broadcast",
      "code": "CONTRACT_VALIDATE_ERROR",
      "match": [
        {
          "contains": [
            "this node does not support estimate energy"
          ]
        }
      ],
      "meaning": "This node does not offer wallet/estimateenergy.",
      "cause": "The message says 'this node does not support estimate energy'. The node operator has switched it off. Use another node, or read energy_used from wallet/triggerconstantcontract.",
      "mayHaveLanded": "no",
      "nextStep": "fix_request",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/framework/src/main/java/org/tron/core/Wallet.java#L3188-L3190"
    },
    {
      "id": "broadcast.CONTRACT_VALIDATE_ERROR.no_constant",
      "group": "broadcast",
      "code": "CONTRACT_VALIDATE_ERROR",
      "match": [
        {
          "contains": [
            "this node does not support constant"
          ]
        }
      ],
      "meaning": "This node does not offer read-only contract calls.",
      "cause": "The message says 'this node does not support constant'. The node operator has switched them off. Use another node.",
      "mayHaveLanded": "no",
      "nextStep": "fix_request",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/framework/src/main/java/org/tron/core/Wallet.java#L3340-L3342"
    },
    {
      "id": "broadcast.CONTRACT_VALIDATE_ERROR",
      "group": "broadcast",
      "code": "CONTRACT_VALIDATE_ERROR",
      "match": [
        {
          "contains": [
            "Contract validate error : "
          ]
        }
      ],
      "distinctive": true,
      "meaning": "The transaction cannot be valid in the present state of the chain. The node refused it.",
      "cause": "The reason is in the message, which many nodes return as hex. Correct the parameters or the account, then build a new transaction.",
      "mayHaveLanded": "no",
      "nextStep": "fix_request",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/framework/src/main/java/org/tron/core/Wallet.java#L618-L622"
    },
    {
      "id": "broadcast.CONTRACT_EXE_ERROR",
      "group": "broadcast",
      "code": "CONTRACT_EXE_ERROR",
      "match": [
        {
          "contains": [
            "Contract execute error : "
          ]
        }
      ],
      "distinctive": true,
      "meaning": "The node could not execute the contract when it checked the transaction, so it did not accept it.",
      "cause": "The reason is in the message. In a reply from wallet/estimateenergy or the gRPC call API it means that the test run failed.",
      "mayHaveLanded": "no",
      "nextStep": "fix_request",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/framework/src/main/java/org/tron/core/Wallet.java#L623-L627"
    },
    {
      "id": "broadcast.BANDWITH_ERROR",
      "group": "broadcast",
      "code": "BANDWITH_ERROR",
      "match": [
        {
          "contains": [
            "Account resource insufficient error."
          ]
        },
        {
          "contains": [
            "The Bandwidth (BW) of your address is not enough to complete a tx"
          ]
        },
        {
          "contains": [
            "Пропускной способности (ПС) вашего адреса недостаточно"
          ]
        }
      ],
      "distinctive": true,
      "meaning": "The sender cannot pay for the size of the transaction. The node refused it.",
      "cause": "Too little bandwidth and too little TRX to burn instead. Free and staked bandwidth are not added together, one of them must cover the whole transaction. The node also sends this code when TRX is missing for a memo, for several signatures or for a new account. Energy does not help here. The code is really spelled without the second D.",
      "mayHaveLanded": "no",
      "nextStep": "fix_request",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/framework/src/main/java/org/tron/core/Wallet.java#L628-L632"
    },
    {
      "id": "broadcast.DUP_TRANSACTION_ERROR.cache",
      "group": "broadcast",
      "code": "DUP_TRANSACTION_ERROR",
      "match": [
        {
          "contains": [
            "Transaction already exists."
          ]
        }
      ],
      "meaning": "This node was sent the same transaction before. That does not prove that it accepted it.",
      "cause": "The message says 'Transaction already exists.'. The node stores the txID before it checks the contract and the expiration, so a transaction that it refused gives this answer too.",
      "mayHaveLanded": "possible",
      "nextStep": "check_status_first",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/framework/src/main/java/org/tron/core/Wallet.java#L570-L578"
    },
    {
      "id": "broadcast.DUP_TRANSACTION_ERROR.processed",
      "group": "broadcast",
      "code": "DUP_TRANSACTION_ERROR",
      "match": [
        {
          "contains": [
            "Dup transaction."
          ]
        }
      ],
      "meaning": "This node has processed the same transaction before. It is waiting or already in a block.",
      "cause": "The message says 'Dup transaction.'. The txID is in the transaction store of the node. The store also holds transactions that wait for a block, so this is no proof of success.",
      "mayHaveLanded": "possible",
      "nextStep": "check_status_first",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/framework/src/main/java/org/tron/core/db/Manager.java#L865-L885"
    },
    {
      "id": "broadcast.DUP_TRANSACTION_ERROR",
      "group": "broadcast",
      "code": "DUP_TRANSACTION_ERROR",
      "distinctive": true,
      "meaning": "This node has seen the same transaction before. That is neither a success nor a failure.",
      "cause": "The node may have accepted it, or refused it after it stored the txID.",
      "mayHaveLanded": "possible",
      "nextStep": "check_status_first",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/framework/src/main/java/org/tron/core/Wallet.java#L570-L578"
    },
    {
      "id": "broadcast.TAPOS_ERROR",
      "group": "broadcast",
      "code": "TAPOS_ERROR",
      "match": [
        {
          "contains": [
            "Tapos check error."
          ]
        }
      ],
      "distinctive": true,
      "meaning": "The transaction names a reference block that this node does not have. The node refused it.",
      "cause": "Often built on one network and sent to another, for example Nile and mainnet. Other causes: ref_block_bytes or ref_block_hash cut wrongly by hand, a transaction that is days old, or a node that is behind. The node checks this before it checks for a duplicate, so a transaction that another node already took can get this answer too. Look up the txID first. If it is still unknown after the expiration time, build a new transaction from a fresh block.",
      "mayHaveLanded": "no",
      "nextStep": "check_status_first",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/framework/src/main/java/org/tron/core/db/Manager.java#L802-L827"
    },
    {
      "id": "broadcast.TOO_BIG_TRANSACTION_ERROR",
      "group": "broadcast",
      "code": "TOO_BIG_TRANSACTION_ERROR",
      "match": [
        {
          "contains": [
            "Too big transaction"
          ]
        },
        {
          "contains": [
            "Too big new account transaction"
          ]
        }
      ],
      "distinctive": true,
      "meaning": "The transaction is larger than the network allows. The node refused it.",
      "cause": "The limit is 500 KB for a transaction. A smaller limit applies when the transaction creates an account. Shorten the memo or the call data.",
      "mayHaveLanded": "no",
      "nextStep": "fix_request",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/framework/src/main/java/org/tron/core/db/Manager.java#L829-L849"
    },
    {
      "id": "broadcast.TRANSACTION_EXPIRATION_ERROR",
      "group": "broadcast",
      "code": "TRANSACTION_EXPIRATION_ERROR",
      "match": [
        {
          "exact": "Transaction expired"
        }
      ],
      "distinctive": true,
      "meaning": "The node refused the transaction because of its expiration time.",
      "cause": "The time has passed, or it is more than 24 hours after the newest block. A transaction that is already in a block can get this answer when it is sent again. Look up the txID first. If it is unknown and the time has passed, build a new one.",
      "mayHaveLanded": "no",
      "nextStep": "check_status_first",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/framework/src/main/java/org/tron/core/db/Manager.java#L850-L863"
    },
    {
      "id": "broadcast.SERVER_BUSY.pending",
      "group": "broadcast",
      "code": "SERVER_BUSY",
      "match": [
        {
          "exact": "Server busy."
        }
      ],
      "meaning": "The node has too many waiting transactions and did not look at this one.",
      "cause": "The message says 'Server busy.'. The node returns it before it stores the txID.",
      "mayHaveLanded": "no",
      "nextStep": "resend_same_bytes",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/framework/src/main/java/org/tron/core/Wallet.java#L564-L568"
    },
    {
      "id": "broadcast.SERVER_BUSY.rejected",
      "group": "broadcast",
      "code": "SERVER_BUSY",
      "match": [
        {
          "exact": "Transaction was rejected locally."
        }
      ],
      "meaning": "The node did not take the transaction and did not pass it on.",
      "cause": "The message says 'Transaction was rejected locally.'. The txID can already be stored, so the same node may answer DUP_TRANSACTION_ERROR next. Send the same signed transaction to another node.",
      "mayHaveLanded": "no",
      "nextStep": "resend_same_bytes",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/framework/src/main/java/org/tron/core/Wallet.java#L592-L599"
    },
    {
      "id": "broadcast.SERVER_BUSY",
      "group": "broadcast",
      "code": "SERVER_BUSY",
      "meaning": "The node did not take the transaction, but the message with the reason is missing.",
      "cause": "This code has two texts, 'Server busy.' and 'Transaction was rejected locally.'. Without the text the case is not clear.",
      "mayHaveLanded": "possible",
      "nextStep": "check_status_first",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/framework/src/main/java/org/tron/core/Wallet.java#L564-L599"
    },
    {
      "id": "broadcast.NO_CONNECTION",
      "group": "broadcast",
      "code": "NO_CONNECTION",
      "match": [
        {
          "exact": "No connection."
        }
      ],
      "meaning": "The node has no peers, so it did not take the transaction.",
      "cause": "The node is cut off from the network. Send the same signed transaction to another node.",
      "mayHaveLanded": "no",
      "nextStep": "resend_same_bytes",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/framework/src/main/java/org/tron/core/Wallet.java#L542-L548"
    },
    {
      "id": "broadcast.NOT_ENOUGH_EFFECTIVE_CONNECTION.before_push",
      "group": "broadcast",
      "code": "NOT_ENOUGH_EFFECTIVE_CONNECTION",
      "match": [
        {
          "contains": [
            "Effective connection:",
            " lt minEffectiveConnection:"
          ]
        }
      ],
      "meaning": "The node has too few peers, so it did not take the transaction.",
      "cause": "The message starts with 'Effective connection:'. The node returns it before it takes the transaction. Send the same signed transaction to another node.",
      "mayHaveLanded": "no",
      "nextStep": "resend_same_bytes",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/framework/src/main/java/org/tron/core/Wallet.java#L554-L561"
    },
    {
      "id": "broadcast.NOT_ENOUGH_EFFECTIVE_CONNECTION.after_push",
      "group": "broadcast",
      "code": "NOT_ENOUGH_EFFECTIVE_CONNECTION",
      "match": [
        {
          "exact": "P2P broadcast failed."
        }
      ],
      "meaning": "The node took the transaction but could not pass it to any peer at that moment.",
      "cause": "The message says 'P2P broadcast failed.'. The node returns it after it took the transaction into its own waiting list, so the transaction can still land. Do not build a new one now.",
      "mayHaveLanded": "possible",
      "nextStep": "check_status_first",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/framework/src/main/java/org/tron/core/Wallet.java#L600-L604"
    },
    {
      "id": "broadcast.NOT_ENOUGH_EFFECTIVE_CONNECTION",
      "group": "broadcast",
      "code": "NOT_ENOUGH_EFFECTIVE_CONNECTION",
      "distinctive": true,
      "meaning": "The node has a problem with its peers, but the message with the details is missing.",
      "cause": "This code has two texts, 'Effective connection:...' before the node takes the transaction and 'P2P broadcast failed.' after it. Without the text the case is not clear.",
      "mayHaveLanded": "possible",
      "nextStep": "check_status_first",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/framework/src/main/java/org/tron/core/Wallet.java#L554-L604"
    },
    {
      "id": "broadcast.BLOCK_UNSOLIDIFIED",
      "group": "broadcast",
      "code": "BLOCK_UNSOLIDIFIED",
      "match": [
        {
          "exact": "Block unsolidified."
        }
      ],
      "distinctive": true,
      "meaning": "The node sees too many blocks without final confirmation and takes no transactions now.",
      "cause": "The network or this node has a problem with confirmation. Wait, or send the same signed transaction to another node.",
      "mayHaveLanded": "no",
      "nextStep": "wait_and_retry",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/framework/src/main/java/org/tron/core/Wallet.java#L535-L540"
    },
    {
      "id": "broadcast.OTHER_ERROR",
      "group": "broadcast",
      "code": "OTHER_ERROR",
      "meaning": "The node had an unexpected error. The reply does not say how far it got.",
      "cause": "The reason is in the message, if there is one. The error can happen before or after the node took the transaction.",
      "mayHaveLanded": "possible",
      "nextStep": "check_status_first",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/framework/src/main/java/org/tron/core/Wallet.java#L652-L656"
    },
    {
      "id": "simulation.SUCCESS",
      "group": "simulation",
      "code": "SUCCESS",
      "meaning": "The test run finished without an error. Nothing was sent.",
      "cause": "The reply comes from a read-only call or from building a transaction. The real transaction can still fail if the state of the chain changes before it lands.",
      "mayHaveLanded": "no",
      "nextStep": "none",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/framework/src/main/java/org/tron/core/Wallet.java#L3375-L3398"
    },
    {
      "id": "simulation.OTHER_ERROR",
      "group": "simulation",
      "code": "OTHER_ERROR",
      "meaning": "The node had an unexpected error in a read-only call. Nothing was sent.",
      "cause": "The reason is in the message, if there is one. Check the parameters, or ask another node.",
      "mayHaveLanded": "no",
      "nextStep": "fix_request",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/framework/src/main/java/org/tron/core/Wallet.java#L4203-L4207"
    },
    {
      "id": "sign_weight.SUCCESS",
      "group": "sign_weight",
      "code": "SUCCESS",
      "meaning": "The node could read the signatures.",
      "cause": "The reply comes from a read-only check of signatures. Nothing was sent.",
      "mayHaveLanded": "no",
      "nextStep": "none",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/framework/src/main/java/org/tron/core/Wallet.java#L824-L833"
    },
    {
      "id": "sign_weight.ENOUGH_PERMISSION",
      "group": "sign_weight",
      "code": "ENOUGH_PERMISSION",
      "meaning": "The signatures have enough weight for this transaction.",
      "cause": "The reply comes from a read-only check of signatures. Nothing was sent.",
      "mayHaveLanded": "no",
      "nextStep": "none",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/framework/src/main/java/org/tron/core/Wallet.java#L740-L741"
    },
    {
      "id": "sign_weight.NOT_ENOUGH_PERMISSION",
      "group": "sign_weight",
      "code": "NOT_ENOUGH_PERMISSION",
      "meaning": "The signatures do not have enough weight for this transaction yet.",
      "cause": "A signature is missing. Compare current_weight with permission.threshold in the reply. The reply comes from a read-only check of signatures. Nothing was sent.",
      "mayHaveLanded": "no",
      "nextStep": "fix_request",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/framework/src/main/java/org/tron/core/Wallet.java#L740-L744"
    },
    {
      "id": "sign_weight.SIGNATURE_FORMAT_ERROR",
      "group": "sign_weight",
      "code": "SIGNATURE_FORMAT_ERROR",
      "meaning": "A signature has the wrong length.",
      "cause": "A TRON signature has 65 bytes, which is 130 hex characters. The reply comes from a read-only check of signatures. Nothing was sent.",
      "mayHaveLanded": "no",
      "nextStep": "fix_request",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/framework/src/main/java/org/tron/core/Wallet.java#L690-L696"
    },
    {
      "id": "sign_weight.COMPUTE_ADDRESS_ERROR",
      "group": "sign_weight",
      "code": "COMPUTE_ADDRESS_ERROR",
      "meaning": "The node cannot calculate an address from a signature.",
      "cause": "The signature bytes are not a valid signature. The reply comes from a read-only check of signatures. Nothing was sent.",
      "mayHaveLanded": "no",
      "nextStep": "fix_request",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/framework/src/main/java/org/tron/core/Wallet.java#L748-L750"
    },
    {
      "id": "sign_weight.PERMISSION_ERROR",
      "group": "sign_weight",
      "code": "PERMISSION_ERROR",
      "meaning": "The key or the permission does not fit this transaction.",
      "cause": "The message has the reason, for example a key that is not in the permission, or an account that does not exist. The reply comes from a read-only check of signatures. Nothing was sent.",
      "mayHaveLanded": "no",
      "nextStep": "fix_request",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/framework/src/main/java/org/tron/core/Wallet.java#L751-L753"
    },
    {
      "id": "sign_weight.OTHER_ERROR",
      "group": "sign_weight",
      "code": "OTHER_ERROR",
      "meaning": "The node could not check the signatures.",
      "cause": "The message has the reason. The reply comes from a read-only check of signatures. Nothing was sent.",
      "mayHaveLanded": "no",
      "nextStep": "fix_request",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/framework/src/main/java/org/tron/core/Wallet.java#L754-L757"
    },
    {
      "id": "vm.DEFAULT",
      "group": "vm",
      "code": "DEFAULT",
      "meaning": "The node gives no contract result.",
      "cause": "This is the empty value of the field. Look up the transaction with wallet/gettransactioninfobyid.",
      "mayHaveLanded": "possible",
      "nextStep": "check_status_first",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/protocol/src/main/protos/core/Tron.proto#L392-L410"
    },
    {
      "id": "vm.SUCCESS",
      "group": "vm",
      "code": "SUCCESS",
      "meaning": "The contract call finished without an error.",
      "cause": "No error. For a token transfer also check the Transfer event in the log.",
      "mayHaveLanded": "possible",
      "nextStep": "none",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/framework/src/main/java/org/tron/common/runtime/RuntimeImpl.java#L78-L84"
    },
    {
      "id": "vm.OUT_OF_ENERGY",
      "group": "vm",
      "code": "OUT_OF_ENERGY",
      "match": [
        {
          "contains": [
            "Not enough energy for '"
          ]
        },
        {
          "contains": [
            "Energy value overflow: actualEnergy["
          ]
        },
        {
          "contains": [
            "NOT ENOUGH ENERGY FOR '"
          ]
        },
        {
          "contains": [
            "FAILED - OUT OF ENERGY"
          ]
        },
        {
          "contains": [
            "FAILED-OUT OF ENERGY"
          ]
        },
        {
          "contains": [
            "The account is out of Energy, or the contract",
            "fee limit has been exceeded"
          ]
        }
      ],
      "distinctive": true,
      "meaning": "The call needed more energy than it was allowed to use.",
      "cause": "Either fee_limit is too low, or the sender has too little energy and TRX. The node takes the smaller of fee_limit / energy price and own energy + TRX balance / energy price. fee_limit covers all energy of the call, also staked and rented energy. The transaction uses up all energy it was allowed to use.",
      "mayHaveLanded": "possible",
      "nextStep": "fix_request",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/actuator/src/main/java/org/tron/core/actuator/VMActuator.java#L583-L624"
    },
    {
      "id": "vm.OUT_OF_TIME",
      "group": "vm",
      "code": "OUT_OF_TIME",
      "match": [
        {
          "contains": [
            "CPU timeout for '"
          ]
        },
        {
          "exact": "Already Time Out"
        }
      ],
      "meaning": "The call ran longer than the network allows.",
      "cause": "The contract does too much work in one transaction, or the node was slow. More energy does not help. Split the work into smaller calls. The transaction uses up all energy it was allowed to use.",
      "mayHaveLanded": "possible",
      "nextStep": "fix_request",
      "source": "https://developers.tron.network/docs/smart-contract-errors"
    },
    {
      "id": "vm.OUT_OF_MEMORY",
      "group": "vm",
      "code": "OUT_OF_MEMORY",
      "match": [
        {
          "contains": [
            "Out of Memory when '",
            "' operation executing"
          ]
        }
      ],
      "meaning": "The call asked for more memory than the virtual machine allows.",
      "cause": "The contract builds too large data in memory. The transaction uses up all energy it was allowed to use.",
      "mayHaveLanded": "possible",
      "nextStep": "fix_request",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/actuator/src/main/java/org/tron/core/vm/program/Program.java#L2638-L2641"
    },
    {
      "id": "vm.ILLEGAL_OPERATION",
      "group": "vm",
      "code": "ILLEGAL_OPERATION",
      "match": [
        {
          "contains": [
            "Invalid operation code: opCode["
          ]
        }
      ],
      "distinctive": true,
      "meaning": "The contract ran an instruction that the virtual machine does not know.",
      "cause": "Often a failed assert() in a contract from an old Solidity version, or a contract compiled for another chain. The transaction uses up all energy it was allowed to use.",
      "mayHaveLanded": "possible",
      "nextStep": "fix_request",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/actuator/src/main/java/org/tron/core/vm/program/Program.java#L2661-L2664"
    },
    {
      "id": "vm.INVALID_CODE",
      "group": "vm",
      "code": "INVALID_CODE",
      "match": [
        {
          "contains": [
            "invalid code: must not begin with 0xef"
          ]
        }
      ],
      "meaning": "The new contract code starts with the byte 0xef, which is not allowed.",
      "cause": "The deployed bytecode is wrong. The transaction uses up all energy it was allowed to use.",
      "mayHaveLanded": "possible",
      "nextStep": "fix_request",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/actuator/src/main/java/org/tron/core/vm/program/Program.java#L2666-L2668"
    },
    {
      "id": "vm.BAD_JUMP_DESTINATION",
      "group": "vm",
      "code": "BAD_JUMP_DESTINATION",
      "match": [
        {
          "contains": [
            "Operation with pc isn't 'JUMPDEST': PC["
          ]
        }
      ],
      "distinctive": true,
      "meaning": "The contract jumped to a place in its code that is not a jump target.",
      "cause": "The bytecode is damaged or was built wrongly. The transaction uses up all energy it was allowed to use.",
      "mayHaveLanded": "possible",
      "nextStep": "fix_request",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/actuator/src/main/java/org/tron/core/vm/program/Program.java#L2670-L2672"
    },
    {
      "id": "vm.STACK_TOO_SMALL",
      "group": "vm",
      "code": "STACK_TOO_SMALL",
      "match": [
        {
          "contains": [
            "Expected stack size ",
            " but actual "
          ]
        }
      ],
      "meaning": "An instruction needed more values than the stack held.",
      "cause": "The bytecode is damaged or was built wrongly. The transaction uses up all energy it was allowed to use.",
      "mayHaveLanded": "possible",
      "nextStep": "fix_request",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/actuator/src/main/java/org/tron/core/vm/program/Program.java#L2674-L2677"
    },
    {
      "id": "vm.STACK_TOO_LARGE",
      "group": "vm",
      "code": "STACK_TOO_LARGE",
      "match": [
        {
          "contains": [
            "Expected: overflow ",
            " elements stack limit"
          ]
        }
      ],
      "meaning": "The stack of the contract grew over its limit.",
      "cause": "The bytecode is damaged or was built wrongly. The transaction uses up all energy it was allowed to use.",
      "mayHaveLanded": "possible",
      "nextStep": "fix_request",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/actuator/src/main/java/org/tron/core/vm/program/Program.java#L382-L392"
    },
    {
      "id": "vm.STACK_OVERFLOW",
      "group": "vm",
      "code": "STACK_OVERFLOW",
      "meaning": "The stack of the contract grew over its limit.",
      "cause": "The value exists in the protocol. The code of java-tron 4.8.3 that sets results does not use it.",
      "mayHaveLanded": "possible",
      "nextStep": "fix_request",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/framework/src/main/java/org/tron/common/runtime/RuntimeImpl.java#L78-L140"
    },
    {
      "id": "vm.JVM_STACK_OVER_FLOW",
      "group": "vm",
      "code": "JVM_STACK_OVER_FLOW",
      "match": [
        {
          "contains": [
            "exceed default JVM stack size!"
          ]
        }
      ],
      "distinctive": true,
      "meaning": "Calls inside the contract were nested too deeply for the node.",
      "cause": "The contract calls itself or other contracts too many times in a row. The transaction uses up all energy it was allowed to use.",
      "mayHaveLanded": "possible",
      "nextStep": "fix_request",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/actuator/src/main/java/org/tron/core/vm/program/Program.java#L2602-L2607"
    },
    {
      "id": "vm.PRECOMPILED_CONTRACT",
      "group": "vm",
      "code": "PRECOMPILED_CONTRACT",
      "meaning": "A contract that is built into the network refused the call.",
      "cause": "The message has the reason. The transaction uses up all energy it was allowed to use.",
      "mayHaveLanded": "possible",
      "nextStep": "fix_request",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/actuator/src/main/java/org/tron/core/vm/program/Program.java#L2647-L2653"
    },
    {
      "id": "vm.TRANSFER_FAILED",
      "group": "vm",
      "code": "TRANSFER_FAILED",
      "match": [
        {
          "contains": [
            "transfer trx failed: "
          ]
        },
        {
          "contains": [
            "transfer trc10 failed: "
          ]
        },
        {
          "exact": "endowment out of long range"
        }
      ],
      "meaning": "The contract tried to send TRX or a TRC-10 token and that failed.",
      "cause": "Often the contract has too little balance, or it sends to itself.",
      "mayHaveLanded": "possible",
      "nextStep": "fix_request",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/actuator/src/main/java/org/tron/core/vm/program/Program.java#L1150-L1175"
    },
    {
      "id": "vm.UNKNOWN",
      "group": "vm",
      "code": "UNKNOWN",
      "meaning": "The call failed for a reason that has no own code in the network.",
      "cause": "This is the value UNKNOWN of the network itself. The message of the transaction may say more.",
      "mayHaveLanded": "possible",
      "nextStep": "check_status_first",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/framework/src/main/java/org/tron/common/runtime/RuntimeImpl.java#L134-L140"
    },
    {
      "id": "vm.REVERT.no_data",
      "group": "vm",
      "code": "REVERT",
      "match": [
        {
          "contains": [
            "REVERT opcode executed"
          ]
        },
        {
          "contains": [
            "FAIL-TRANSACTION REVERT"
          ]
        }
      ],
      "meaning": "The contract stopped the call. The reason is not in this input.",
      "cause": "The texts 'REVERT opcode executed' (node) and 'FAIL-TRANSACTION REVERT' (block explorer) never hold the reason. tronweb throws only the first of them and drops the revert data. Call wallet/triggerconstantcontract on the node yourself with the same sender, contract and call data, and pass the whole reply. For a sent transaction pass the reply of wallet/gettransactioninfobyid. More energy or a higher fee limit does not help.",
      "mayHaveLanded": "possible",
      "nextStep": "fix_request",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/framework/src/main/java/org/tron/core/Wallet.java#L3390-L3395"
    },
    {
      "id": "vm.REVERT.error_string",
      "group": "vm",
      "code": "REVERT",
      "meaning": "The contract stopped the call and gave a reason.",
      "cause": "A check in the contract failed. The reason is the text that the contract author wrote. More energy or a higher fee limit does not help.",
      "mayHaveLanded": "possible",
      "nextStep": "fix_request",
      "source": "https://docs.soliditylang.org/en/latest/control-structures.html#panic-via-assert-and-error-via-require"
    },
    {
      "id": "vm.REVERT.panic",
      "group": "vm",
      "code": "REVERT",
      "meaning": "The contract stopped the call because of a Solidity panic.",
      "cause": "The code of the contract hit a bug or an input that it does not handle, for example an overflow or an index out of range. More energy or a higher fee limit does not help.",
      "mayHaveLanded": "possible",
      "nextStep": "fix_request",
      "source": "https://docs.soliditylang.org/en/latest/control-structures.html#panic-via-assert-and-error-via-require"
    },
    {
      "id": "vm.REVERT.custom",
      "group": "vm",
      "code": "REVERT",
      "meaning": "If this data comes from a revert, the contract stopped the call with a custom error.",
      "cause": "The first 4 bytes name the error. Pass the ABI of the contract to get its name and values. The error can come from another contract that was called inside, then its ABI is needed. More energy or a higher fee limit does not help.",
      "mayHaveLanded": "possible",
      "nextStep": "fix_request",
      "source": "https://docs.soliditylang.org/en/latest/abi-spec.html#errors"
    },
    {
      "id": "vm.REVERT.empty",
      "group": "vm",
      "code": "REVERT",
      "meaning": "The contract stopped the call and gave no reason.",
      "cause": "A check without a text failed, or the function does not exist in the contract. USDT on TRON never gives a reason: explainUsdtRevert (Python: explain_usdt_revert) checks the usual causes. More energy or a higher fee limit does not help.",
      "mayHaveLanded": "possible",
      "nextStep": "fix_request",
      "source": "https://docs.soliditylang.org/en/latest/control-structures.html#panic-via-assert-and-error-via-require"
    },
    {
      "id": "vm.REVERT.unknown",
      "group": "vm",
      "code": "REVERT",
      "meaning": "The contract stopped the call. The returned data is cut or has no known form.",
      "cause": "The data is not Error(string), not Panic(uint256) and not shaped like a custom error. More energy or a higher fee limit does not help.",
      "mayHaveLanded": "possible",
      "nextStep": "fix_request",
      "source": "https://docs.soliditylang.org/en/latest/abi-spec.html#errors"
    },
    {
      "id": "http.LACK_OF_COMPUTING_RESOURCES",
      "group": "http",
      "code": "LACK_OF_COMPUTING_RESOURCES",
      "match": [
        {
          "contains": [
            "lack of computing resources"
          ]
        }
      ],
      "meaning": "The node has reached its own request limit and did not run this request.",
      "cause": "The message says 'lack of computing resources'. The node checks the limit before it reads the request. Wait, send fewer requests, or use another node.",
      "mayHaveLanded": "no",
      "nextStep": "wait_and_retry",
      "source": "https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/framework/src/main/java/org/tron/core/services/http/servlets/RateLimiterServlet.java#L176-L206"
    },
    {
      "id": "http.HTTP_429",
      "group": "http",
      "code": "HTTP_429",
      "match": [
        {
          "contains": [
            "request credit rate exceeded"
          ]
        },
        {
          "contains": [
            "exceeds the frequency limit"
          ]
        },
        {
          "contains": [
            "status code 429"
          ]
        },
        {
          "contains": [
            "HTTP Error 429"
          ]
        },
        {
          "contains": [
            "429 Client Error"
          ]
        },
        {
          "contains": [
            "429 Too Many Requests"
          ]
        }
      ],
      "meaning": "Too many requests. The service in front of the node refused this one.",
      "cause": "TronGrid counts credits per second and per day, not requests. Wait a few seconds, send fewer calls at once, or add an API key. If this was a broadcast, send the same signed transaction again: the txID stays the same, so it cannot be paid twice.",
      "mayHaveLanded": "possible",
      "nextStep": "wait_and_retry",
      "source": "https://developers.tron.network/reference/rate-limits"
    },
    {
      "id": "http.HTTP_401",
      "group": "http",
      "code": "HTTP_401",
      "match": [
        {
          "exact": "ApiKey not exists"
        },
        {
          "contains": [
            "status code 401"
          ]
        },
        {
          "contains": [
            "HTTP Error 401"
          ]
        },
        {
          "contains": [
            "401 Client Error"
          ]
        },
        {
          "contains": [
            "401 Unauthorized"
          ]
        }
      ],
      "meaning": "The API key is missing or wrong.",
      "cause": "The service in front of the node did not accept the key. For TronGrid the header is TRON-PRO-API-KEY.",
      "mayHaveLanded": "possible",
      "nextStep": "fix_request",
      "source": "https://developers.tron.network/docs/errors"
    },
    {
      "id": "http.HTTP_403",
      "group": "http",
      "code": "HTTP_403",
      "match": [
        {
          "contains": [
            "status code 403"
          ]
        },
        {
          "contains": [
            "HTTP Error 403"
          ]
        },
        {
          "contains": [
            "403 Client Error"
          ]
        },
        {
          "contains": [
            "403 Forbidden"
          ]
        }
      ],
      "meaning": "The service in front of the node blocked the request.",
      "cause": "The key, the origin or the address of the caller is not allowed, or a temporary block is active. Read the body and check the access settings of the service.",
      "mayHaveLanded": "possible",
      "nextStep": "fix_request",
      "source": "https://developers.tron.network/docs/errors"
    },
    {
      "id": "http.HTTP_503",
      "group": "http",
      "code": "HTTP_503",
      "match": [
        {
          "contains": [
            "status code 503"
          ]
        },
        {
          "contains": [
            "HTTP Error 503"
          ]
        },
        {
          "contains": [
            "503 Server Error"
          ]
        },
        {
          "contains": [
            "503 Service Unavailable"
          ]
        }
      ],
      "meaning": "The service was not available. The reply does not say if the node got the request.",
      "cause": "Overload or maintenance in front of the node. If this was a broadcast, look up the txID, then send the same signed transaction again if it is unknown.",
      "mayHaveLanded": "possible",
      "nextStep": "check_status_first",
      "source": "https://developers.tron.network/docs/errors"
    },
    {
      "id": "wallet.WALLET_NO_FUNDS_FOR_FEE.trx",
      "group": "wallet",
      "code": "WALLET_NO_FUNDS_FOR_FEE",
      "match": [
        {
          "contains": [
            "Insufficient TRX to cover the transaction fee"
          ]
        },
        {
          "contains": [
            "Недостаточно TRX для покрытия комиссии за транзакцию"
          ]
        },
        {
          "contains": [
            "Insufficient TRX balance to cover network fees"
          ]
        },
        {
          "contains": [
            "Недостаточно TRX для оплаты комиссии сети"
          ]
        },
        {
          "contains": [
            "Not enough TRX for the network fee"
          ]
        },
        {
          "contains": [
            "Недостаточно TRX для сетевой комиссии"
          ]
        }
      ],
      "meaning": "The wallet found too little TRX for the network fee. It stopped before sending.",
      "cause": "The wallet compared its own estimate of the fee with the TRX balance of the sender. TRON burns TRX for the bandwidth and energy that the sender lacks, also when you send USDT. Send TRX to the sender address, or get enough energy and bandwidth for the transfer. A wallet can also miss energy that you already have: a user reported this for Trezor Suite 26.10.3.",
      "mayHaveLanded": "no",
      "nextStep": "fix_request",
      "source": "https://developers.tron.network/docs/resource-model"
    },
    {
      "id": "wallet.WALLET_NO_FUNDS_FOR_FEE.any",
      "group": "wallet",
      "code": "WALLET_NO_FUNDS_FOR_FEE",
      "match": [
        {
          "exact": "Not enough funds to cover the blockchain fee"
        },
        {
          "exact": "Недостаточно средств для оплаты комиссии блокчейна"
        }
      ],
      "meaning": "The wallet found no way to pay the network fee. It stopped before sending.",
      "cause": "The message does not say what is missing. Tonkeeper shows it for USDT on TRON when none of the ways to pay that it offers you has enough: TRX, TON, its battery or free transfers. Top up one of them. To pay with TRX, send TRX to the sender address.",
      "mayHaveLanded": "no",
      "nextStep": "fix_request",
      "source": "https://developers.tron.network/docs/resource-model"
    },
    {
      "id": "other.UNKNOWN",
      "group": "other",
      "code": "UNKNOWN",
      "meaning": "This input is not in the table, so there is no safe explanation.",
      "cause": "Read the text itself. If this came from sending a transaction, the transaction may have landed.",
      "mayHaveLanded": "possible",
      "nextStep": "check_status_first",
      "source": "https://developers.tron.network/docs/errors"
    }
  ],
  "panics": {
    "0": "compiler panic",
    "1": "assert failed",
    "17": "arithmetic overflow or underflow",
    "18": "division or modulo by zero",
    "33": "value too big or negative for an enum",
    "34": "storage byte array encoded wrongly",
    "49": "pop on an empty array",
    "50": "array index out of bounds",
    "65": "too much memory allocated or array too large",
    "81": "call to a zero function pointer"
  }
}
