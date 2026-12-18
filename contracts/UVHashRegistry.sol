// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract UVHashRegistry {
    struct Record {
        string deviceId;
        string dataHash;
        uint256 timestamp;
    }

    Record[] public records;

    event DataStored(
        uint256 indexed index,
        string deviceId,
        string dataHash,
        uint256 timestamp
    );

    function storeData(
        string memory _deviceId,
        string memory _dataHash
    ) public {
        uint256 idx = records.length;
        records.push(
            Record({
                deviceId: _deviceId,
                dataHash: _dataHash,
                timestamp: block.timestamp
            })
        );
        emit DataStored(idx, _deviceId, _dataHash, block.timestamp);
    }

    function getCount() public view returns (uint256) {
        return records.length;
    }

    function getRecord(uint256 index)
        public
        view
        returns (string memory, string memory, uint256)
    {
        require(index < records.length, "Record index out of bounds");
        Record memory r = records[index];
        return (r.deviceId, r.dataHash, r.timestamp);
    }
}